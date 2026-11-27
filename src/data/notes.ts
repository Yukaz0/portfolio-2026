// Catatan teknis dari pekerjaan di sistem produksi. Aturan:
// - Tanpa kode, tanpa nama perusahaan, host, nama topic, atau identifier internal.
// - Angka hanya dari pengukuran yang metodologinya ada di repo (laporan uji, pesan commit).
// - Status yang belum selesai ditulis apa adanya (mis. gate cutover yang masih ditunda).

import type { Locale } from '../i18n/config';

export interface NoteSection {
  heading: string;
  paragraphs: string[];
}

export interface NoteTable {
  caption: string;
  head: string[];
  rows: string[][];
}

export interface NoteContent {
  title: string;
  summary: string;
  sections: NoteSection[];
  table?: NoteTable;
  /** Index section tempat tabel disisipkan (setelah section tersebut). */
  tableAfter?: number;
  takeaways: string[];
}

export interface Note {
  slug: string;
  date: string;
  tags: string[];
  content: Record<Locale, NoteContent>;
}

export const NOTES: Note[] = [
  {
    slug: 'reconnect-storm-chaos-test',
    date: '2026-11',
    tags: ['Rust', 'OPC UA', 'Kafka', 'Chaos testing'],
    content: {
      en: {
        title: 'A 1000-device chaos test and the reconnect storm it exposed',
        summary:
          'Before a protocol gateway went near production, I built a harness that kills, freezes and flaps 1000 simulated field devices. It found a synchronized reconnect herd that dropped 710 messages, a status flood, and a leaking metric. Jitter fixed the drops and cut median recovery in half, but it made the slowest device slower.',
        sections: [
          {
            heading: 'Context',
            paragraphs: [
              'The service is a gateway between OPC UA field devices and Kafka: one actor per device holds the session, subscribes to its data points, and publishes changes and connection status. It had just been rewritten in Rust, and happy-path tests said nothing about what happens when a whole site loses its network at once.',
              'So the question was concrete: when hundreds of devices fail at once, how fast do we notice, how fast do we recover, and do we lose anything on the way back?',
            ],
          },
          {
            heading: 'The harness',
            paragraphs: [
              'Everything ran locally: 1000 simulated OPC UA servers with 20 changing nodes each, a local Postgres for configuration, and PocketKafka, my own Kafka-compatible broker, as the message bus. A tap consumer timestamped every status and data message so detection and recovery could be measured per device, not eyeballed from logs.',
              'Six scenarios: hard kill and silent freeze on 10% of devices, the same on 100% of devices for 30 seconds, and two five-minute runs of random flapping (5% of devices every 10 seconds), one with hard closes and one with a proxy that silently blackholes traffic. Each run also recorded CPU, memory, file descriptors, database connections, socket states and the service\'s own gauges.',
            ],
          },
          {
            heading: 'What it found',
            paragraphs: [
              'Silent failures were handled well: a 5-second health-read timeout bounded detection to about 5 seconds, sockets closed cleanly, and all 1000 devices came back with zero stuck sessions. Database connections stayed at 4 or fewer through every storm, so reconnects never fanned out to Postgres.',
              'The problems were about synchronization. Reconnect backoff was exponential but had no jitter, so after a 30-second outage every device retried at the same moments and all 1000 recovered inside a 43 ms window. In the freeze-and-resume scenario, that herd flushed into the bounded publisher queues at once and 710 messages were dropped.',
              'Two more findings: the service re-sent an offline status on every failed connect attempt instead of only on change, which produced about 10,000 status messages per minute during a full outage. And the subscription gauge was incremented on every reconnect but never decremented, so after storms it reported up to 2.5 times the real number of subscriptions.',
            ],
          },
          {
            heading: 'The fixes',
            paragraphs: [
              'Three changes, all in the per-device actor: backoff now starts at 1 second, doubles to a 15-second cap, and carries ±25% jitter; status and its paired log event are emitted only when the state actually changes; and the subscription counter is tied to a guard that decrements it when the session is torn down.',
              'Then the same scenarios were run again with the same parameters.',
            ],
          },
        ],
        tableAfter: 3,
        table: {
          caption: 'Same harness, before and after (1000 devices)',
          head: ['Measurement', 'Before', 'After'],
          rows: [
            ['Messages dropped after freeze-and-resume', '710', '0'],
            ['Median recovery after 30 s hard outage', '7.0 s', '3.9 s'],
            ['Time until all 1000 devices are back', '7.1 s', '18.3 s'],
            ['Status messages per minute during full outage', '~10,000', '~4,000'],
            ['Subscription gauge vs live sessions', '2,000 vs 1,000', '1,000 vs 1,000'],
          ],
        },
        takeaways: [
          'Exponential backoff without jitter is a metronome. Lockstep recovery looks fast in a dashboard and is exactly what overflows a bounded queue.',
          'Jitter is a trade, not a free win: the median halved, but the last device now waits longer. I report both numbers because the slowest device is the one an operator notices.',
          'Emit state on change, not on attempt. A status topic that repeats itself during an outage hides the one message that matters.',
          'Measure from the outside. The tap consumer and socket snapshots caught a metric that was lying about itself.',
        ],
      },
      id: {
        title: 'Uji chaos 1000 perangkat dan badai reconnect yang ditemukannya',
        summary:
          'Sebelum gateway protokol menyentuh produksi, saya membuat harness yang mematikan, membekukan, dan membuat 1000 perangkat lapangan simulasi putus-sambung. Hasilnya: kawanan reconnect serempak yang membuang 710 pesan, banjir status, dan metrik yang bocor. Jitter menghapus pesan hilang dan memangkas median waktu pulih jadi setengah, tapi membuat perangkat paling lambat jadi lebih lambat.',
        sections: [
          {
            heading: 'Konteks',
            paragraphs: [
              'Layanan ini adalah gateway antara perangkat lapangan OPC UA dan Kafka: satu actor per perangkat memegang sesi, berlangganan data point, lalu mengirim perubahan nilai dan status koneksi. Layanan baru saja ditulis ulang dengan Rust, dan test jalur normal tidak menjawab apa yang terjadi saat jaringan satu lokasi putus bersamaan.',
              'Jadi pertanyaannya konkret: saat ratusan perangkat gagal bersamaan, seberapa cepat kita tahu, seberapa cepat pulih, dan apakah ada data yang hilang di jalan pulang?',
            ],
          },
          {
            heading: 'Harness uji',
            paragraphs: [
              'Semua berjalan lokal: 1000 server OPC UA simulasi dengan 20 node yang berubah per server, Postgres lokal untuk konfigurasi, dan PocketKafka, broker kompatibel Kafka buatan saya sendiri, sebagai jalur pesan. Sebuah consumer pengamat mencatat waktu setiap pesan status dan data, sehingga waktu deteksi dan pemulihan terukur per perangkat, bukan ditebak dari log.',
              'Ada enam skenario: kill paksa dan freeze diam-diam pada 10% perangkat, hal yang sama pada 100% perangkat selama 30 detik, serta dua run lima menit dengan putus-sambung acak (5% perangkat tiap 10 detik), satu dengan penutupan paksa dan satu lewat proxy yang diam-diam menelan trafik. Setiap run juga merekam CPU, memori, file descriptor, koneksi database, status socket, dan gauge milik layanan.',
            ],
          },
          {
            heading: 'Temuan',
            paragraphs: [
              'Kegagalan diam ditangani dengan baik: timeout baca health 5 detik membatasi deteksi di sekitar 5 detik, socket tertutup bersih, dan 1000 perangkat kembali tanpa satu pun sesi yang macet. Koneksi database tetap 4 atau kurang di semua badai, jadi reconnect tidak pernah membanjiri Postgres.',
              'Masalahnya ada di sinkronisasi. Backoff reconnect memang eksponensial tapi tanpa jitter, sehingga setelah gangguan 30 detik semua perangkat mencoba ulang di detik yang sama dan 1000 perangkat pulih dalam jendela 43 ms. Di skenario freeze lalu resume, kawanan ini masuk ke antrean publisher yang terbatas secara bersamaan dan 710 pesan terbuang.',
              'Dua temuan lain: layanan mengirim ulang status offline di setiap percobaan connect yang gagal, bukan hanya saat berubah, sehingga muncul sekitar 10.000 pesan status per menit saat gangguan total. Lalu gauge subscription dinaikkan di setiap reconnect tapi tidak pernah diturunkan, sehingga setelah badai nilainya sampai 2,5 kali jumlah subscription sebenarnya.',
            ],
          },
          {
            heading: 'Perbaikan',
            paragraphs: [
              'Tiga perubahan, semuanya di actor per perangkat: backoff kini mulai dari 1 detik, berlipat sampai batas 15 detik, dan diberi jitter ±25%; status dan log pasangannya hanya dikirim saat keadaan benar-benar berubah; dan penghitung subscription diikat ke guard yang menurunkannya saat sesi ditutup.',
              'Lalu skenario yang sama dijalankan ulang dengan parameter yang sama.',
            ],
          },
        ],
        tableAfter: 3,
        table: {
          caption: 'Harness sama, sebelum dan sesudah (1000 perangkat)',
          head: ['Pengukuran', 'Sebelum', 'Sesudah'],
          rows: [
            ['Pesan terbuang setelah freeze lalu resume', '710', '0'],
            ['Median waktu pulih setelah gangguan keras 30 dtk', '7,0 dtk', '3,9 dtk'],
            ['Waktu sampai 1000 perangkat kembali semua', '7,1 dtk', '18,3 dtk'],
            ['Pesan status per menit saat gangguan total', '~10.000', '~4.000'],
            ['Gauge subscription vs sesi hidup', '2.000 vs 1.000', '1.000 vs 1.000'],
          ],
        },
        takeaways: [
          'Backoff eksponensial tanpa jitter adalah metronom. Pemulihan serempak terlihat cepat di dashboard, padahal itulah yang membuat antrean terbatas meluap.',
          'Jitter adalah tukar-tambah, bukan untung gratis: median turun setengah, tapi perangkat terakhir kini menunggu lebih lama. Saya laporkan dua angka itu karena perangkat paling lambat adalah yang dilihat operator.',
          'Kirim status saat berubah, bukan saat mencoba. Topic status yang berulang selama gangguan justru menyembunyikan satu pesan yang penting.',
          'Ukur dari luar. Consumer pengamat dan snapshot socket menangkap metrik yang berbohong tentang dirinya sendiri.',
        ],
      },
    },
  },
  {
    slug: 'detecting-dead-field-devices',
    date: '2026-11',
    tags: ['Go', 'Modbus TCP', 'Kafka', 'Reliability'],
    content: {
      en: {
        title: 'Noticing a dead field device in milliseconds, not 60 to 90 seconds',
        summary:
          'A Modbus gateway only marked a device offline after ten failed polling cycles. Fixing that meant reacting to the first transport error, probing actively, catching half-open sockets, and then untangling the locks, queues and races that a faster failover exposed.',
        sections: [
          {
            heading: 'Context',
            paragraphs: [
              'The service polls registers from Modbus TCP devices and publishes values and a per-device online status to Kafka. Downstream, operators and alarm logic trust that status. When a device dropped off the network, the gateway kept retrying the poll and only reported it offline after ten consecutive error cycles, which in practice was 60 to 90 seconds of showing stale data as if it were live.',
            ],
          },
          {
            heading: 'Detect on the first real signal',
            paragraphs: [
              'A timeout on one register block and a reset connection are different kinds of failure. The polling loop now aborts the remaining blocks as soon as it sees a transport error (end of stream, reset, timeout) and publishes the offline status immediately, then hands the device to the reconnect path.',
              'Some failures never produce an error: a cable is pulled somewhere in the middle and the socket stays half-open. Two mechanisms cover that. TCP keepalive at 5 seconds lets the kernel notice a dead peer, and an active probe reads a single register with a short timeout (500 ms by default) so a silent device is detected even between polls. Status is now sent as a continuous heartbeat, so a missing heartbeat downstream is itself a signal.',
            ],
          },
          {
            heading: 'What faster failover broke',
            paragraphs: [
              'Reacting faster surfaced problems that slow failover had hidden. A probe could time out after the connection had already been replaced, and its late result would mark a healthy new connection as dead. Each connection now carries a generation number, and results from an older generation are discarded.',
              'Reconnect could also re-enter a lock it already held, a recursive deadlock that only appeared when failure handling ran quickly enough to overlap. And dialing a dead device inside the per-client lock meant one unreachable device could stall startup, the Kafka consumers, the pollers and the stats endpoint. Dialing now happens outside the lock and in the background, with a fixed lock order, and the readiness probe reports that startup finished rather than how many devices happen to be connected.',
            ],
          },
          {
            heading: 'Protecting the message path',
            paragraphs: [
              'When the broker was unreachable, the Kafka client library kept unbounded per-partition queues, and memory grew to several gigabytes. It was replaced by a bounded outbound queue with one drain worker: when the queue is full, telemetry is dropped and counted instead of buffered, so memory stays flat and polling never blocks.',
              'Not all messages are equal in that queue. Status changes are prioritized over telemetry, queued telemetry for a device that just went offline is discarded, and consumer offsets are committed only after the handler succeeds, with bounded retries, so a crash does not silently skip a command.',
              'The protocol parser was hardened at the same time: frame lengths outside the valid range are rejected, partial reads are completed instead of misparsed, and a quantity check that a 16-bit cast could wrap (65,537 becoming 1) now validates before the cast.',
            ],
          },
        ],
        takeaways: [
          'Count failures by kind, not by number. One transport error says more than ten timeouts.',
          'Silence needs its own detector. Keepalive and an active probe catch the half-open socket that polling alone never sees.',
          'Speeding up failure handling exposes races. Tag every connection with a generation and ignore answers from the past.',
          'Never do network I/O while holding a lock that other parts of the service need.',
          'Bound every queue and decide in advance which messages may be dropped. Status and commands may not; a stale sensor value can.',
        ],
      },
      id: {
        title: 'Mengetahui perangkat lapangan mati dalam milidetik, bukan 60 sampai 90 detik',
        summary:
          'Sebuah gateway Modbus baru menandai perangkat offline setelah sepuluh siklus polling gagal. Memperbaikinya berarti bereaksi pada error transport pertama, memeriksa secara aktif, menangkap socket setengah terbuka, lalu membereskan lock, antrean, dan race yang muncul karena failover jadi lebih cepat.',
        sections: [
          {
            heading: 'Konteks',
            paragraphs: [
              'Layanan ini membaca register dari perangkat Modbus TCP lalu mengirim nilai dan status online per perangkat ke Kafka. Di hilir, operator dan logika alarm memercayai status itu. Saat perangkat lepas dari jaringan, gateway terus mencoba polling dan baru melaporkan offline setelah sepuluh siklus error berturut-turut. Dalam praktik, itu 60 sampai 90 detik menampilkan data basi seolah masih hidup.',
            ],
          },
          {
            heading: 'Deteksi dari sinyal nyata pertama',
            paragraphs: [
              'Timeout di satu blok register dan koneksi yang di-reset adalah dua jenis kegagalan yang berbeda. Loop polling kini menghentikan sisa blok begitu melihat error transport (akhir stream, reset, timeout) dan langsung mengirim status offline, lalu menyerahkan perangkat ke jalur reconnect.',
              'Sebagian kegagalan tidak pernah menghasilkan error: kabel tercabut di tengah jalan dan socket tetap setengah terbuka. Ada dua mekanisme untuk itu. TCP keepalive 5 detik membuat kernel sadar lawan bicaranya sudah mati, dan probe aktif membaca satu register dengan timeout pendek (default 500 ms) sehingga perangkat yang diam tetap terdeteksi di antara polling. Status kini dikirim sebagai heartbeat terus-menerus, jadi heartbeat yang hilang di hilir juga menjadi sinyal.',
            ],
          },
          {
            heading: 'Yang rusak karena failover lebih cepat',
            paragraphs: [
              'Bereaksi lebih cepat memunculkan masalah yang dulu tersembunyi oleh failover yang lambat. Sebuah probe bisa timeout setelah koneksinya sudah diganti, dan hasil yang terlambat itu menandai koneksi baru yang sehat sebagai mati. Setiap koneksi kini membawa nomor generasi, dan hasil dari generasi lama dibuang.',
              'Reconnect juga bisa masuk lagi ke lock yang sedang ia pegang, deadlock rekursif yang hanya muncul saat penanganan kegagalan cukup cepat untuk saling tumpang tindih. Lalu membuka koneksi ke perangkat mati di dalam lock per klien membuat satu perangkat yang tak terjangkau bisa menahan startup, consumer Kafka, poller, dan endpoint statistik. Koneksi kini dibuka di luar lock dan di latar belakang dengan urutan lock yang tetap, dan probe readiness melaporkan bahwa startup sudah selesai, bukan berapa perangkat yang kebetulan terhubung.',
            ],
          },
          {
            heading: 'Melindungi jalur pesan',
            paragraphs: [
              'Saat broker tak terjangkau, library klien Kafka menyimpan antrean per partisi tanpa batas, dan memori naik sampai beberapa gigabyte. Library itu diganti dengan antrean keluar terbatas dan satu worker pengirim: saat antrean penuh, telemetri dibuang dan dihitung alih-alih ditumpuk, sehingga memori tetap datar dan polling tidak pernah tertahan.',
              'Tidak semua pesan setara di antrean itu. Perubahan status didahulukan di atas telemetri, telemetri yang sudah antre untuk perangkat yang baru offline dibuang, dan offset consumer baru di-commit setelah handler berhasil, dengan retry terbatas, sehingga crash tidak diam-diam melewatkan sebuah perintah.',
              'Parser protokol diperkuat sekaligus: panjang frame di luar rentang valid ditolak, pembacaan parsial dilengkapi alih-alih salah diurai, dan pemeriksaan jumlah yang bisa lolos karena cast 16-bit (65.537 menjadi 1) kini divalidasi sebelum cast.',
            ],
          },
        ],
        takeaways: [
          'Hitung kegagalan berdasarkan jenis, bukan jumlah. Satu error transport lebih bermakna daripada sepuluh timeout.',
          'Kesunyian butuh detektor sendiri. Keepalive dan probe aktif menangkap socket setengah terbuka yang tidak pernah terlihat oleh polling.',
          'Mempercepat penanganan kegagalan membuka race. Beri setiap koneksi nomor generasi dan abaikan jawaban dari masa lalu.',
          'Jangan melakukan I/O jaringan sambil memegang lock yang dibutuhkan bagian lain dari layanan.',
          'Batasi setiap antrean dan putuskan sejak awal pesan mana yang boleh dibuang. Status dan perintah tidak boleh; nilai sensor yang basi boleh.',
        ],
      },
    },
  },
  {
    slug: 'shadow-mode-gateway-migration',
    date: '2026-11',
    tags: ['Rust', 'OPC UA', 'Kafka', 'Migration'],
    content: {
      en: {
        title: 'Rewriting a live gateway without betting on the cutover',
        summary:
          'A protocol gateway that talks to field equipment was ported to Rust. Instead of switching over and hoping, the new build runs in shadow mode next to the old one, with every write command disabled, while a diff tool compares their output message by message.',
        sections: [
          {
            heading: 'Context',
            paragraphs: [
              'The gateway connects OPC UA devices to Kafka and also executes commands such as writing a value or operating equipment. The goal was to align it with the other gateways on the same Rust stack. The behaviour reference was the existing production implementation, not the spec: downstream consumers depend on the exact message format, down to key order, integer versus float, and null versus a missing field.',
              'Byte-level tests against captured traffic can prove the new code matches the old one. They cannot prove the old one was right, and they cannot reproduce what real devices do over days. That gap is what shadow mode is for.',
            ],
          },
          {
            heading: 'Design that makes shadowing possible',
            paragraphs: [
              'Each device is owned by a single actor that holds the OPC UA client and receives commands through a mailbox. Because only the actor touches the client, a configuration reload can never race a command, and commands reuse the live session instead of opening a new connection each time.',
              'Between the actors and Kafka sits a bounded channel with an explicit policy: value changes are sent with a non-blocking attempt and dropped and counted when the channel is full, because the next change carries a fresher value; status and command responses wait for space, because losing them is not acceptable.',
            ],
          },
          {
            heading: 'How shadow mode works',
            paragraphs: [
              'In shadow mode the new build reads the same inputs as production but publishes every output with a topic suffix and joins its own consumer group, so it never steals messages from the live service. Every command that writes to a device is rejected with a clear error before any I/O, and this is enforced at two layers so one missed check cannot reach equipment. Read commands still run normally.',
              'The mode flag is fail-closed: it must agree with the topic suffix, and an unrecognised or inconsistent value stops the service instead of letting it start as a second production instance.',
            ],
          },
          {
            heading: 'Comparing two streams that never line up',
            paragraphs: [
              'Two services observing the same devices do not produce messages at the same instant or in the same order. The diff tool pairs messages by device and address within a time window (5 seconds by default) using broker timestamps rather than payload time, prefers a candidate with an identical normalised value before falling back to the nearest one, and keeps a bounded number of pending messages per key so a stuck side cannot exhaust memory.',
              'Deliberate differences are written down before the comparison starts. One example: the old client never renewed its secure channel, while the new one renews at three quarters of the lifetime the server grants. That changes runtime behaviour but not the message format, and documenting it keeps the diff honest.',
            ],
          },
          {
            heading: 'Where it stands',
            paragraphs: [
              'The shadow mode, the diff tool and the cutover artifacts (image, manifests with secrets kept out of the applied config, a pipeline that verifies the image) are done. The cutover itself is gated on 72 hours of zero diff in the field, including device disconnects and configuration changes, and that gate has not been run yet. Rollback is redeploying the previous image tag.',
            ],
          },
        ],
        takeaways: [
          'Golden bytes prove "same as before". Only shadow traffic proves "correct in the field". You need both.',
          'A shadow that can write to equipment is not a shadow. Block writes in more than one layer and fail closed on configuration.',
          'Pair messages by identity and a time window, not by arrival order.',
          'Write down intentional deviations before comparing, or every diff becomes an argument.',
          'Define the cutover gate in hours and conditions, and do not cut over until it passes.',
        ],
      },
      id: {
        title: 'Menulis ulang gateway yang sedang berjalan tanpa berjudi saat cutover',
        summary:
          'Sebuah gateway protokol yang berbicara dengan peralatan lapangan di-port ke Rust. Alih-alih langsung mengganti dan berharap, versi baru berjalan dalam shadow mode di samping versi lama, dengan semua perintah tulis dimatikan, sementara alat diff membandingkan keluarannya pesan demi pesan.',
        sections: [
          {
            heading: 'Konteks',
            paragraphs: [
              'Gateway ini menghubungkan perangkat OPC UA ke Kafka dan juga menjalankan perintah seperti menulis nilai atau mengoperasikan peralatan. Tujuannya menyeragamkan dengan gateway lain di stack Rust yang sama. Acuan perilakunya adalah implementasi produksi yang ada, bukan spesifikasi: konsumen di hilir bergantung pada format pesan yang persis, sampai urutan key, integer versus float, dan null versus field yang hilang.',
              'Test tingkat byte terhadap trafik yang direkam bisa membuktikan kode baru sama dengan kode lama. Test itu tidak bisa membuktikan kode lama benar, dan tidak bisa meniru perilaku perangkat nyata selama berhari-hari. Celah itulah fungsi shadow mode.',
            ],
          },
          {
            heading: 'Desain yang memungkinkan shadow',
            paragraphs: [
              'Setiap perangkat dimiliki satu actor yang memegang klien OPC UA dan menerima perintah lewat mailbox. Karena hanya actor yang menyentuh klien, reload konfigurasi tidak pernah bentrok dengan perintah, dan perintah memakai sesi yang sudah hidup alih-alih membuka koneksi baru setiap kali.',
              'Di antara actor dan Kafka ada channel terbatas dengan kebijakan yang jelas: perubahan nilai dikirim tanpa menunggu lalu dibuang dan dihitung jika channel penuh, karena perubahan berikutnya membawa nilai yang lebih baru; status dan respons perintah menunggu sampai ada ruang, karena kehilangan keduanya tidak bisa diterima.',
            ],
          },
          {
            heading: 'Cara kerja shadow mode',
            paragraphs: [
              'Dalam shadow mode, versi baru membaca input yang sama dengan produksi tapi mengirim semua keluaran ke topic berakhiran khusus dan bergabung ke consumer group sendiri, sehingga tidak pernah merebut pesan dari layanan yang sedang hidup. Setiap perintah yang menulis ke perangkat ditolak dengan error yang jelas sebelum ada I/O, dan ini dijaga di dua lapisan sehingga satu pemeriksaan yang terlewat tidak bisa sampai ke peralatan. Perintah baca tetap berjalan normal.',
              'Flag mode ini fail-closed: nilainya harus cocok dengan akhiran topic, dan nilai yang tidak dikenal atau tidak konsisten menghentikan layanan alih-alih membiarkannya jalan sebagai instance produksi kedua.',
            ],
          },
          {
            heading: 'Membandingkan dua aliran yang tidak pernah sejajar',
            paragraphs: [
              'Dua layanan yang mengamati perangkat yang sama tidak menghasilkan pesan di detik yang sama atau dengan urutan yang sama. Alat diff memasangkan pesan berdasarkan perangkat dan alamat dalam jendela waktu (default 5 detik) memakai timestamp broker, bukan waktu di payload, mendahulukan kandidat dengan nilai ternormalisasi yang identik sebelum jatuh ke kandidat terdekat, dan membatasi jumlah pesan tertunda per key sehingga satu sisi yang macet tidak bisa menghabiskan memori.',
              'Perbedaan yang disengaja dicatat sebelum perbandingan dimulai. Contohnya: klien lama tidak pernah memperbarui secure channel, sedangkan klien baru memperbaruinya di tiga perempat masa berlaku yang diberikan server. Itu mengubah perilaku runtime tapi tidak mengubah format pesan, dan mencatatnya membuat diff tetap jujur.',
            ],
          },
          {
            heading: 'Posisi saat ini',
            paragraphs: [
              'Shadow mode, alat diff, dan artefak cutover (image, manifest dengan secret yang dipisahkan dari konfigurasi yang di-apply, pipeline yang memverifikasi image) sudah selesai. Cutover sendiri dijaga oleh gate 72 jam tanpa selisih di lapangan, termasuk saat perangkat putus-sambung dan konfigurasi berubah, dan gate itu belum dijalankan. Rollback cukup dengan deploy ulang tag image sebelumnya.',
            ],
          },
        ],
        takeaways: [
          'Golden bytes membuktikan "sama seperti sebelumnya". Hanya trafik shadow yang membuktikan "benar di lapangan". Keduanya perlu.',
          'Shadow yang bisa menulis ke peralatan bukan shadow. Blokir perintah tulis di lebih dari satu lapisan dan buat konfigurasinya fail-closed.',
          'Pasangkan pesan berdasarkan identitas dan jendela waktu, bukan urutan datang.',
          'Catat penyimpangan yang disengaja sebelum membandingkan, atau setiap selisih jadi perdebatan.',
          'Tetapkan gate cutover dalam jam dan kondisi, dan jangan cutover sebelum lulus.',
        ],
      },
    },
  },
];

export function noteBySlug(slug: string): Note | undefined {
  return NOTES.find((n) => n.slug === slug);
}
