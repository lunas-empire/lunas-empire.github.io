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

const shortTasks={
  minister:['Zuerst Minister-Buff holen','Get the minister buff first'],
  research:['Forschung bündeln','Combine research upgrades'],
  construction:['Bau beschleunigen','Use construction speedups'],
  radarSave:['Radar bis 1 unter Maximum sparen','Save radar tasks up to one below the limit'],
  radarClaim:['Radaraufgaben abschließen und abholen','Complete and claim radar tasks'],
  gatheringClaim:['Ressourcen einsammeln','Collect gathered resources'],
  gatheringPrep:['Rückkehr Montag nach 00:05 ST planen','Plan return after 00:05 ST Monday'],
  groupWar:['Gemeinsam teleportieren und angreifen','Teleport and attack together'],
  hero:['Helden verbessern','Upgrade heroes'],
  mobilize:['VS-Aufgaben im Spiel prüfen','Check VS tasks in game'],
  s2FuelTask:['Kohle, Ofen und Spenden prüfen','Check coal, furnace and donations']
};
export function shortTask(id,lang) {
  const index=['de','en'].indexOf(lang);
  return shortTasks[id]?.[index];
}
