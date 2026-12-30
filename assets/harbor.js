// Short navigation labels are separate from the long guide translations.
const labels = {
  de:['Heimathafen','Willkommen an Bord!','Heute kurz','Tagesübersicht','Starke Arbeit, Crew!','Archiv','Zug','Ein Team. Eine Crew.'],
  en:['Home port','Welcome aboard!','At a glance','Full overview','Great work, crew!','Archive','Train','One team. One crew.'],
  uk:['Домашній порт','Вітаємо на борту!','Коротко','Огляд дня','Чудова робота, командо!','Архів','Поїзд','Одна команда. Один екіпаж.'],
  ja:['母港','ようこそ！','今日の要点','今日の詳細','みんな、お疲れさま！','アーカイブ','列車','ひとつのチーム、ひとつの船。'],
  fr:['Port d’attache','Bienvenue à bord !','En bref','Vue du jour','Bravo, équipage !','Archives','Train','Une équipe. Un équipage.'],
  it:['Porto','Benvenuti a bordo!','In breve','Panoramica','Ottimo lavoro, ciurma!','Archivio','Treno','Una squadra. Una ciurma.'],
  id:['Pelabuhan','Selamat datang!','Sekilas','Ringkasan hari ini','Kerja bagus, kru!','Arsip','Kereta','Satu tim. Satu kru.'],
  ar:['الميناء','أهلًا بكم على متن السفينة!','نظرة سريعة','ملخص اليوم','أحسنتم يا طاقم!','الأرشيف','القطار','فريق واحد. طاقم واحد.'],
  ko:['모항','승선을 환영합니다!','오늘의 핵심','오늘의 개요','수고했어요, 선원들!','보관함','열차','한 팀, 한 배.'],
  sv:['Hemmahamn','Välkommen ombord!','I korthet','Dagsöversikt','Bra jobbat, besättning!','Arkiv','Tåg','Ett lag. En besättning.'],
  pt:['Porto','Boas-vindas a bordo!','Resumo','Visão do dia','Bom trabalho, tripulação!','Arquivo','Trem','Uma equipe. Uma tripulação.'],
  nl:['Thuishaven','Welkom aan boord!','In het kort','Dagoverzicht','Goed gedaan, bemanning!','Archief','Trein','Eén team. Eén bemanning.'],
  th:['ท่าเรือ','ยินดีต้อนรับขึ้นเรือ!','สรุปวันนี้','ภาพรวมวันนี้','เยี่ยมมาก ลูกเรือ!','คลัง','รถไฟ','ทีมเดียวกัน เรือเดียวกัน'],
  km:['កំពង់ផែ','សូមស្វាគមន៍មកលើនាវា!','សង្ខេបថ្ងៃនេះ','ទិដ្ឋភាពថ្ងៃនេះ','ធ្វើបានល្អណាស់!','បណ្ណសារ','រថភ្លើង','ក្រុមតែមួយ នាវាតែមួយ។'],
  fil:['Daungan','Maligayang pagsakay!','Buod ngayon','Buong araw','Ang galing, mga kasama!','Archive','Tren','Isang koponan. Isang tripulante.']
};
export function harborCopy(lang) {
  const [home,welcome,quick,overview,done,archive,train,motto]=labels[lang] || labels.en;
  return {home,welcome,quick,overview,done,archive,train,motto};
}

const reportNames={
  de:['Allianz-Entwicklung','R4-Bericht'], en:['Alliance trends','R4 report'], uk:['Динаміка альянсу','Звіт R4'],
  ja:['同盟の推移','R4レポート'], fr:['Évolution de l’alliance','Rapport R4'], it:['Andamento alleanza','Rapporto R4'],
  id:['Tren aliansi','Laporan R4'], ar:['تطور التحالف','تقرير R4'], ko:['연맹 추이','R4 보고서'],
  sv:['Allianstrender','R4-rapport'], pt:['Evolução da aliança','Relatório R4'], nl:['Alliantieontwikkeling','R4-rapport'],
  th:['แนวโน้มพันธมิตร','รายงาน R4'], km:['និន្នាការសម្ព័ន្ធ','របាយការណ៍ R4'], fil:['Takbo ng alyansa','Ulat ng R4']
};
export function archiveTitle(key,lang) {
  const [allianceTrends,weeklyReport]=reportNames[lang] || reportNames.en;
  return {allianceTrends,weeklyReport}[key];
}

// Same order as the member language selector. Details keep the complete guide text.
const languages=['de','en','uk','ja','fr','it','id','ar','ko','sv','pt','nl','th','km','fil'];
const shortTasks={
  minister:["Zuerst Minister-Buff holen","Get the minister buff first","Спершу отримайте бонус міністра","先に大臣バフを獲得","Bonus du ministre d’abord","Prima il bonus ministro","Ambil buff menteri dahulu","فعّل تعزيز الوزير أولًا","장관 버프 먼저 받기","Hämta ministerbonus först","Pegue o bônus de ministro antes","Eerst ministerbonus ophalen","รับบัฟรัฐมนตรีก่อน","យកប៊ូហ្វរដ្ឋមន្ត្រីមុន","Kunin muna ang minister buff"],
  research:["Forschung bündeln","Combine research upgrades","Об’єднайте дослідження","研究をまとめて進める","Regroupez les recherches","Raggruppa le ricerche","Gabungkan riset","اجمع ترقيات البحث","연구 업그레이드 모으기","Samla forskningslyften","Agrupe as pesquisas","Combineer onderzoek","รวมการวิจัย","បញ្ចូលការស្រាវជ្រាវជាក្រុម","Pagsabayin ang pananaliksik"],
  construction:["Bau beschleunigen","Speed up construction","Прискорте будівництво","建設を加速","Accélérez la construction","Accelera le costruzioni","Percepat pembangunan","سرّع البناء","건설 가속","Snabba på bygget","Acelere a construção","Versnel de bouw","เร่งการก่อสร้าง","ពន្លឿនការសាងសង់","Pabilisin ang pagtatayo"],
  radarSave:["Radar bis 1 unter Maximum sparen","Save radar tasks up to one below max","Залиште 1 місце на радарі","レーダーは上限の1つ手前まで温存","Gardez une place libre au radar","Lascia un posto libero al radar","Sisakan 1 slot radar","اترك خانة رادار واحدة فارغة","레이더 한 칸 남겨 두기","Spara radaruppdrag, lämna en plats","Deixe uma vaga no radar","Houd één radarplek vrij","เก็บภารกิจเรดาร์ไว้ เหลือ 1 ช่อง","ទុកកន្លែងរ៉ាដាទំនេរ ១","Mag-iwan ng isang puwang sa radar"],
  radarClaim:["Radaraufgaben abschließen und abholen","Finish and claim radar tasks","Виконайте й заберіть завдання радара","レーダー任務を完了し報酬受取","Terminez les missions radar et récupérez les gains","Completa e riscuoti le missioni radar","Selesaikan dan klaim tugas radar","أنهِ مهام الرادار واستلم المكافآت","레이더 임무 완료 및 수령","Slutför och hämta radaruppdrag","Conclua e resgate as missões de radar","Rond radartaken af en claim ze","ทำภารกิจเรดาร์และรับรางวัล","បញ្ចប់ភារកិច្ចរ៉ាដា និងយករង្វាន់","Tapusin at kunin ang radar rewards"],
  gatheringClaim:["Ressourcen einsammeln","Collect gathered resources","Заберіть ресурси","採集資源を回収","Récupérez les ressources","Ritira le risorse","Ambil sumber daya","اجمع الموارد","자원 수령","Hämta resurser","Colete os recursos","Haal grondstoffen op","เก็บทรัพยากร","ប្រមូលធនធាន","Kunin ang mga nakalap na yaman"],
  gatheringPrep:["Rückkehr Montag nach 00:05 ST planen","Plan return Monday after 00:05 ST","Повернення в понеділок після 00:05 ST","月曜00:05 ST以降に帰還","Retour lundi après 00:05 ST","Rientro lunedì dopo le 00:05 ST","Kembali Senin setelah 00:05 ST","العودة الاثنين بعد 00:05 ST","월요일 00:05 ST 이후 귀환","Åter måndag efter 00:05 ST","Retorno segunda após 00:05 ST","Maandag na 00:05 ST terug","กลับวันจันทร์หลัง 00:05 ST","ត្រឡប់ថ្ងៃចន្ទក្រោយ 00:05 ST","Bumalik Lunes lampas 00:05 ST"],
  groupWar:["Gemeinsam teleportieren und angreifen","Teleport and attack together","Телепортуйтесь і атакуйте разом","一緒に転移して攻撃","Téléportez-vous et attaquez ensemble","Teletrasporto e attacco di gruppo","Teleportasi dan serang bersama","انتقلوا وهاجموا معًا","함께 이동하고 공격","Teleportera och anfall ihop","Teleporte e ataque em grupo","Teleporteer en val samen aan","เทเลพอร์ตและโจมตีพร้อมกัน","ផ្លាស់ទី និងវាយរួមគ្នា","Sabay mag-teleport at umatake"],
  hero:["Helden verbessern","Upgrade heroes","Покращте героїв","英雄を強化","Améliorez les héros","Potenzia gli eroi","Tingkatkan hero","طوّر الأبطال","영웅 강화","Uppgradera hjältar","Melhore os heróis","Verbeter helden","อัปเกรดฮีโร่","ដំឡើងកម្រិតវីរបុរស","I-upgrade ang mga bayani"],
  mobilize:["VS-Aufgaben im Spiel prüfen","Check VS tasks in game","Перевірте завдання VS у грі","ゲーム内のVS任務を確認","Vérifiez les missions VS en jeu","Controlla le missioni VS in gioco","Cek tugas VS di game","راجع مهام VS في اللعبة","게임 내 VS 임무 확인","Kolla VS-uppdragen i spelet","Confira as tarefas VS no jogo","Bekijk VS-taken in het spel","ตรวจภารกิจ VS ในเกม","ពិនិត្យភារកិច្ច VS ក្នុងហ្គេម","Tingnan ang VS tasks sa laro"],
  s2FuelTask:["Kohle, Ofen und Spenden prüfen","Check coal, furnace and donations","Перевірте вугілля, піч і внески","石炭・溶鉱炉・寄付を確認","Vérifiez charbon, four et dons","Controlla carbone, forno e donazioni","Cek batu bara, tungku dan donasi","راجع الفحم والفرن والتبرعات","석탄, 용광로, 기부 확인","Kolla kol, ugn och donationer","Confira carvão, fornalha e doações","Controleer kolen, oven en donaties","ตรวจถ่านหิน เตา และการบริจาค","ពិនិត្យធ្យូង ឡ និងការបរិច្ចាគ","Suriin ang uling, pugon at donasyon"],
  shield:["Vor dem Ausloggen Schild aktivieren","Shield before logging off","Увімкніть щит перед виходом","ログアウト前にシールド","Bouclier avant déconnexion","Scudo prima di uscire","Aktifkan perisai sebelum keluar","فعّل الدرع قبل الخروج","종료 전 보호막 켜기","Aktivera sköld före utloggning","Ative o escudo antes de sair","Schild aan voor uitloggen","เปิดโล่ก่อนออกเกม","បើកខែលមុនចាកចេញ","Mag-shield bago mag-log out"],
  prepare:["Ressourcen und Beschleuniger sparen","Save resources and speedups","Збережіть ресурси та прискорення","資源と加速を温存","Gardez ressources et accélérateurs","Conserva risorse e acceleratori","Simpan sumber daya dan percepatan","ادّخر الموارد والتسريعات","자원과 가속 아이템 아끼기","Spara resurser och snabbningar","Guarde recursos e aceleradores","Bewaar grondstoffen en versnellers","เก็บทรัพยากรและตัวเร่ง","រក្សាធនធាន និងឧបករណ៍បង្កើនល្បឿន","Itabi ang resources at speedups"],
  drone:["Drohne verbessern · 16–20 ST","Upgrade drone · 16–20 ST","Покращте дрон · 16–20 ST","ドローン強化 · 16–20 ST","Améliorez le drone · 16–20 ST","Potenzia il drone · 16–20 ST","Tingkatkan drone · 16–20 ST","طوّر المسيّرة · 16–20 ST","드론 강화 · 16–20 ST","Uppgradera drönaren · 16–20 ST","Melhore o drone · 16–20 ST","Upgrade drone · 16–20 ST","อัปเกรดโดรน · 16–20 ST","ដំឡើងកម្រិតដ្រូន · 16–20 ST","I-upgrade ang drone · 16–20 ST"],
  buildings:["Fertige Gebäude abholen","Claim completed buildings","Заберіть готові будівлі","完成した建物を回収","Validez les bâtiments terminés","Ritira gli edifici finiti","Klaim bangunan selesai","استلم المباني المكتملة","완공 건물 수령","Hämta färdiga byggnader","Resgate edifícios concluídos","Claim voltooide gebouwen","รับอาคารที่สร้างเสร็จ","ទទួលអគារដែលសាងសង់រួច","Kunin ang tapos na gusali"],
  star:["Sternmissionen erledigen","Complete star missions","Виконайте зоряні місії","星任務を完了","Terminez les missions étoilées","Completa le missioni stella","Selesaikan misi bintang","أكمل مهام النجوم","별 임무 완료","Slutför stjärnuppdrag","Conclua missões de estrela","Voltooi steropdrachten","ทำภารกิจดาว","បញ្ចប់បេសកកម្មផ្កាយ","Tapusin ang star missions"],
  orange:["Nur orange Trucks und Geheimaufträge","Orange trucks and secret tasks only","Лише помаранчеві вантажівки й таємні завдання","橙色のトラックと極秘任務のみ","Camions et missions secrètes orange uniquement","Solo camion e missioni segrete arancioni","Hanya truk dan tugas rahasia oranye","شاحنات ومهام سرية برتقالية فقط","주황색 트럭과 비밀 임무만","Bara orange lastbilar och hemliga uppdrag","Só caminhões e missões secretas laranja","Alleen oranje trucks en geheime taken","รถบรรทุกและภารกิจลับสีส้มเท่านั้น","តែឡាន និងបេសកកម្មសម្ងាត់ពណ៌ទឹកក្រូច","Orange na trak at secret tasks lang"],
  radarSaturday:["Radar nach R4/R5-Ansage","Follow R4/R5 radar orders","Радар за вказівкою R4/R5","レーダーはR4/R5の指示に従う","Radar selon les consignes R4/R5","Radar secondo gli ordini R4/R5","Ikuti arahan radar R4/R5","اتبع تعليمات الرادار من R4/R5","레이더는 R4/R5 지시 확인","Följ radarorder från R4/R5","Siga as ordens de radar do R4/R5","Volg radaradvies van R4/R5","ทำตามคำสั่งเรดาร์ R4/R5","ធ្វើតាមការណែនាំរ៉ាដា R4/R5","Sundin ang utos ng R4/R5 sa radar"]
};
export function shortTask(id,lang) {
  return shortTasks[id]?.[languages.indexOf(lang)];
}

// Row-major positions. Cells 16–23 live on the 4 × 2 supplemental sheet, 24–39 on the shared guide sheet.
const artwork={
  radarSave:0,radarClaim:0,radarSaturday:0,s2StartRadar:0,
  gatheringClaim:1,gatheringPrep:1,prepare:1,minister:2,vip:20,research:3,tech1:19,tech2:19,
  construction:4,buildings:4,s2StartFactory:29,shield:5,s2BeastTask:21,s2CityTask:22,boss:21,doom:21,trucks:17,bases:22,groupWar:6,rallies:6,
  s2FuelTask:8,s2ClaimsTask:13,s2StartHeat:27,s2KitchenTask:9,s2KitchenLast:9,
  s2PrepTask:18,s2PrepPlace:14,s2PrepRadar:0,s2SkillsTask:19,s2StartKill:21,
  s2StartJoin:14,s2StartDig:28,s2StartNight:27,s2FactoryTask:29,s2WeekTask:11,s2StormTask:7,
  s2HeroTask:36,s2VioletTask:37,s2FactionTask:34,s2CapitalTask:22,s2NuclearTask:35,
  s2ShowTask:6,s2DuelTask:34,s2RewardTask:13,s2OilTask:31,s2MarketTask:26,
  hero:10,star:37,phone:11,radar:0,orange:17,mobilize:18,drone:16,stamina1:23,stamina2:23
};
const categoryArt={freebies:13,alliance:14,action:6,map:0,timing:12};
export function missionArt(task,kind) {
  if (Object.hasOwn(artwork,task.id)) return artwork[task.id];
  if (task.id.startsWith('s2War')) return 6;
  if (task.id.startsWith('s2Close')) return 13;
  return categoryArt[task.category] ?? (kind==='season'?7:kind==='vs'?6:11);
}
