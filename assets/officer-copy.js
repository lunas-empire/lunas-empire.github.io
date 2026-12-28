import { OFFICER_LANGUAGES, translateOfficerText } from './native-admin-i18n.js';
import { archiveTitle } from './harbor.js';
import { duelCopy } from './native-duel-league-i18n.js';
import { opponentCopy } from './opponent-intelligence-i18n.js';

// Authored labels only. Player names, search terms and evidence never enter the translator.
const labels={
  members:'Mitglieder', train:'Züge', alliance:'Allianz', more:'Verwaltung', donations:'Spenden', today:'Heute',
  profile:'Spielerakte', watch:'Mitglieder-Abgleich', registry:'Ränge & Archiv', absences:'Abwesenheiten',
  tasks:'Aufgaben', events:'Allianz-Events', diplomacy:'Diplomatie', requirements:'Mindestwerte & Regeln',
  access:'Zugangscodes', activity:'Änderungsprotokoll', search:'Suche', openTasks:'Offene Aufgaben',
  confirmed:'Bestätigt', cancel:'Abbrechen', close:'Schließen', source:'Quelle', refresh:'Aktualisieren',
  findMember:'Spieler suchen', week:'Woche', unknown:'Unbekannt', away:'Abwesend', rank:'Rang',
  logout:'Abmelden', account:'Mein Zugang', all:'Alle', active:'Aktiv', home:'Zur Website', player:'Spieler',
  power:'Stärke', kills:'Kills', retry:'Erneut laden', edit:'Bearbeiten', former:'Ehemalige Mitglieder',
  assignee:'Zuständig', substitute:'Ersatz', open:'Offen', done:'Erledigt', in_progress:'In Arbeit', blocked:'Blockiert',
  due:'Frist',attendance:'Teilnehmer',waves:'Wellen',finished:'Abgeschlossen',failed:'Nicht geschafft',note:'Notiz',priority:'Priorität',
  rides:'Zugfahrten', archive:'Archiv', nextTrain:'Nächster Zug', focus:'Heute wichtig', unconfirmed:'Unbestätigt',
  shortcuts:'Schnellzugriff', noDriver:'Fahrer offen', plan:'Zugplanung', absence:'Abwesenheit', settings:'Einstellungen',
};
const rows={
  urgent:"Dringend|Urgent|Терміново|緊急|Urgent|Urgente|Mendesak|عاجل|긴급|Brådskande|Urgente|Dringend|เร่งด่วน|បន្ទាន់|Agaran",
  high:"Hoch|High|Високий|高|Élevée|Alta|Tinggi|عالية|높음|Hög|Alta|Hoog|สูง|ខ្ពស់|Mataas",
  normal:"Normal|Normal|Звичайний|通常|Normale|Normale|Normal|عادية|보통|Normal|Normal|Normaal|ปกติ|ធម្មតា|Karaniwan",
  low:"Niedrig|Low|Низький|低|Faible|Bassa|Rendah|منخفضة|낮음|Låg|Baixa|Laag|ต่ำ|ទាប|Mababa",
  met:"Ziel erreicht|Target met|Ціль досягнуто|目標達成|Objectif atteint|Obiettivo raggiunto|Target tercapai|تحقق الهدف|목표 달성|Mål uppnått|Meta atingida|Doel behaald|ถึงเป้าหมาย|សម្រេចគោលដៅ|Naabot ang target",
  own:"Mir zugewiesen|Assigned to me|Призначено мені|自分の担当|Mes tâches|Assegnate a me|Tugas saya|مسندة إليّ|내 담당|Tilldelade mig|Atribuídas a mim|Aan mij toegewezen|งานที่ได้รับ|បានប្រគល់ឱ្យខ្ញុំ|Nakatalaga sa akin",
  fullReport:"Vollständiger Bericht|Full report|Повний звіт|レポート全文|Rapport complet|Rapporto completo|Laporan lengkap|التقرير الكامل|전체 보고서|Hela rapporten|Relatório completo|Volledig rapport|รายงานฉบับเต็ม|របាយការណ៍ពេញលេញ|Buong ulat",
  assigned:"Vergeben|Assigned|Призначено|割り当て済み|Attribué|Assegnato|Ditugaskan|تم التعيين|배정됨|Tilldelad|Atribuído|Toegewezen|มอบหมายแล้ว|បានចាត់តាំង|Naitalaga",
  completed:"Gefahren|Completed|Завершено|運行済み|Effectué|Completato|Selesai|اكتملت الرحلة|운행 완료|Genomförd|Concluído|Voltooid|เดินรถแล้ว|បានបញ្ចប់|Natapos",
  cancelled:"Abgesagt|Cancelled|Скасовано|中止|Annulé|Annullato|Dibatalkan|ملغى|취소됨|Inställd|Cancelado|Geannuleerd|ยกเลิก|បានលុបចោល|Kinansela",
  planned:"Geplant|Planned|Заплановано|予定|Prévu|Pianificato|Direncanakan|مخطط|예정|Planerad|Planeado|Gepland|วางแผนแล้ว|បានគ្រោងទុក|Nakaplano",
  vacant:"Unbesetzt|Unassigned|Вільно|空席|Non attribué|Non assegnato|Belum diisi|غير مخصص|미배정|Ledig|Não atribuído|Onbezet|ไม่มีผู้รับ|ទំនេរ|Walang nakatalaga",
  suggestion:"Vorschlag|Suggestion|Пропозиція|候補|Suggestion|Proposta|Saran|اقتراح|추천|Förslag|Sugestão|Voorstel|ข้อเสนอแนะ|សំណើ|Mungkahi",
  ride:"Zugfahrt|Train ride|Поїздка|列車の運行|Trajet|Corsa|Perjalanan kereta|رحلة القطار|열차 운행|Tågresa|Viagem de comboio|Treinrit|เที่ยวรถไฟ|ជើងរថភ្លើង|Biyahe sa tren",
  dailyGoal:"Tagesziel|Daily goal|Денна ціль|日次目標|Objectif du jour|Obiettivo giornaliero|Target harian|الهدف اليومي|일일 목표|Dagsmål|Meta diária|Dagdoel|เป้าหมายรายวัน|គោលដៅប្រចាំថ្ងៃ|Pang-araw-araw na target",
  weeklyGoal:"Wochenziel|Weekly goal|Тижнева ціль|週間目標|Objectif hebdomadaire|Obiettivo settimanale|Target mingguan|الهدف الأسبوعي|주간 목표|Veckomål|Meta semanal|Weekdoel|เป้าหมายรายสัปดาห์|គោលដៅប្រចាំសប្តាហ៍|Lingguhang target",
  snapshot:"Momentaufnahme|Snapshot|Знімок|記録時点|Instantané|Istantanea|Data saat dicatat|لقطة وقت التسجيل|기록 시점|Ögonblicksbild|Registo pontual|Momentopname|ข้อมูล ณ เวลาที่บันทึก|ទិន្នន័យពេលថត|Tala sa oras ng pagkuha",
  satCutoff:"Geprüfter Samstagstand|Verified Saturday snapshot|Перевірені дані за суботу|土曜の確認済み記録|Relevé de samedi vérifié|Rilevazione di sabato verificata|Catatan Sabtu terverifikasi|سجل السبت المؤكد|토요일 확인 기록|Verifierad lördagsmätning|Registo de sábado verificado|Geverifieerde zaterdagstand|ข้อมูลวันเสาร์ที่ตรวจสอบแล้ว|កំណត់ត្រាថ្ងៃសៅរ៍បានផ្ទៀងផ្ទាត់|Naveripikang tala ng Sabado",
  trend:"Entwicklung|Progress|Динаміка|推移|Évolution|Andamento|Perkembangan|التطور|추이|Utveckling|Evolução|Ontwikkeling|แนวโน้ม|វឌ្ឍនភាព|Pag-unlad",
  final:"Finalisiert|Final|Завершено|確定済み|Définitif|Definitivo|Final|نهائي|최종|Slutligt|Final|Definitief|สรุปแล้ว|ចុងក្រោយ|Pinal",
  period:"Zeitraum|Period|Період|期間|Période|Periodo|Periode|الفترة|기간|Period|Período|Periode|ระยะเวลา|រយៈពេល|Panahon",
  recorded:"Erfasst|Recorded|Зафіксовано|記録済み|Relevé|Registrato|Tercatat|مسجّل|기록됨|Registrerat|Registado|Vastgelegd|บันทึกแล้ว|បានកត់ត្រា|Naitala",
  original:'Originalbeleg|Original evidence|Оригінал|元の記録|Justificatif original|Prova originale|Bukti asli|الدليل الأصلي|원본 자료|Originalunderlag|Comprovativo original|Origineel bewijs|หลักฐานต้นฉบับ|ភស្តុតាងដើម|Orihinal na katibayan',
  administration:'Rang & Status|Rank & status|Ранг і статус|ランクと状態|Rang et statut|Grado e stato|Pangkat dan status|الرتبة والحالة|등급 및 상태|Rang och status|Classificação e estado|Rang en status|อันดับและสถานะ|ថ្នាក់ និងស្ថានភាព|Ranggo at katayuan',
  owner:'Website-Eigentümerin|Site owner|Власник сайту|サイト所有者|Propriétaire du site|Proprietario del sito|Pemilik situs|مالك الموقع|사이트 소유자|Webbplatsägare|Proprietário do site|Site-eigenaar|เจ้าของเว็บไซต์|ម្ចាស់គេហទំព័រ|May-ari ng site',
  expired:'Sitzung abgelaufen. Bitte erneut anmelden.|Session expired. Sign in again.|Сеанс завершився. Увійдіть знову.|セッションが切れました。もう一度ログインしてください。|Session expirée. Reconnectez-vous.|Sessione scaduta. Accedi di nuovo.|Sesi berakhir. Masuk lagi.|انتهت الجلسة. سجّل الدخول مجددًا.|세션이 만료되었습니다. 다시 로그인하세요.|Sessionen har gått ut. Logga in igen.|Sessão expirada. Entre novamente.|Sessie verlopen. Meld je opnieuw aan.|เซสชันหมดอายุ เข้าสู่ระบบอีกครั้ง|សម័យបានផុតកំណត់។ សូមចូលម្ដងទៀត។|Nag-expire ang session. Mag-sign in muli.',
  army_power:'Armeestärke|Army power|Сила армії|軍隊戦力|Puissance de l’armée|Potenza esercito|Kekuatan pasukan|قوة الجيش|군대 전투력|Arméstyrka|Poder do exército|Legersterkte|พลังของกองทัพ|កម្លាំងកងទ័ព|Lakas ng hukbo',
  total_troops:'Gesamttruppen|Total troops|Усього військ|総兵力|Total des troupes|Truppe totali|Total pasukan|إجمالي القوات|총 병력|Totalt antal trupper|Total de tropas|Totaal troepen|จำนวนทหารทั้งหมด|កងទ័ពសរុប|Kabuuang tropa',
  drone:'Drohne|Drone|Дрон|ドローン|Drone|Drone|Drone|طائرة مسيّرة|드론|Drönare|Drone|Drone|โดรน|ដ្រូន|Drone',
  overview:'Start|Home|Головна|ホーム|Accueil|Inizio|Beranda|الرئيسية|홈|Start|Início|Start|หน้าแรก|ទំព័រដើម|Simula',
  vs:'Leistung|Performance|Результати|実績|Performances|Rendimento|Kinerja|الأداء|성과|Resultat|Desempenho|Prestaties|ผลงาน|លទ្ធផល|Pagganap',
  reports:'Berichte|Reports|Звіти|レポート|Rapports|Rapporti|Laporan|التقارير|보고서|Rapporter|Relatórios|Rapporten|รายงาน|របាយការណ៍|Mga ulat',
  menu:'Menü|Menu|Меню|メニュー|Menu|Menu|Menu|القائمة|메뉴|Meny|Menu|Menu|เมนู|ម៉ឺនុយ|Menu',
  back:'Zurück|Back|Назад|戻る|Retour|Indietro|Kembali|رجوع|뒤로|Tillbaka|Voltar|Terug|ย้อนกลับ|ត្រឡប់|Bumalik',
  readiness:'Bereitschaft|Readiness|Готовність|準備状況|Préparation|Preparazione|Kesiapan|الجاهزية|준비 상태|Beredskap|Preparação|Gereedheid|ความพร้อม|ការត្រៀមខ្លួន|Kahandaan',
  allianceAnalysis:'Allianzanalyse|Alliance analysis|Аналіз альянсу|同盟分析|Analyse d’alliance|Analisi alleanza|Analisis aliansi|تحليل التحالف|연맹 분석|Alliansanalys|Análise da aliança|Alliantieanalyse|วิเคราะห์พันธมิตร|វិភាគសម្ព័ន្ធ|Pagsusuri ng alyansa',
  dataQuality:'Datenqualität|Data quality|Якість даних|データ品質|Qualité des données|Qualità dei dati|Kualitas data|جودة البيانات|데이터 품질|Datakvalitet|Qualidade dos dados|Datakwaliteit|คุณภาพข้อมูล|គុណភាពទិន្នន័យ|Kalidad ng datos',
  reviews:'Prüffälle|Reviews|Перевірки|確認案件|Dossiers à vérifier|Verifiche|Pemeriksaan|حالات المراجعة|검토 항목|Granskningar|Revisões|Controles|รายการตรวจสอบ|ករណីត្រួតពិនិត្យ|Mga pagsusuri',
  pending:'Prüfung offen|Review pending|Очікує перевірки|要確認|À vérifier|Da verificare|Perlu ditinjau|بانتظار المراجعة|검토 대기|Behöver granskas|Por verificar|Controle nodig|รอตรวจสอบ|រង់ចាំពិនិត្យ|Susuriin pa',
  missing:'Nicht erfasst|Not recorded|Не зафіксовано|未記録|Non relevé|Non registrato|Belum dicatat|غير مسجّل|기록 없음|Ej registrerat|Sem registo|Niet vastgelegd|ยังไม่ได้บันทึก|មិនទាន់កត់ត្រា|Walang tala',
  corrected:'Korrigiert|Corrected|Виправлено|修正済み|Corrigé|Corretto|Dikoreksi|تم التصحيح|수정됨|Korrigerat|Corrigido|Gecorrigeerd|แก้ไขแล้ว|បានកែតម្រូវ|Naitama',
  provisional:'Vorläufig|Provisional|Попередньо|暫定|Provisoire|Provvisorio|Sementara|مبدئي|잠정|Preliminärt|Provisório|Voorlopig|ชั่วคราว|បណ្ដោះអាសន្ន|Pansamantala',
  unavailable:'Nicht verfügbar|Unavailable|Недоступно|利用不可|Indisponible|Non disponibile|Tidak tersedia|غير متاح|사용 불가|Ej tillgängligt|Indisponível|Niet beschikbaar|ไม่พร้อมใช้งาน|មិនអាចប្រើបាន|Hindi magagamit',
  partial:'Daten unvollständig|Incomplete data|Неповні дані|一部のデータのみ|Données incomplètes|Dati incompleti|Data tidak lengkap|بيانات غير مكتملة|불완전한 데이터|Ofullständiga data|Dados incompletos|Onvolledige gegevens|ข้อมูลไม่ครบ|ទិន្នន័យមិនពេញលេញ|Kulang ang datos',
  details:'Details|Details|Подробиці|詳細|Détails|Dettagli|Rincian|التفاصيل|상세 정보|Detaljer|Detalhes|Details|รายละเอียด|ព័ត៌មានលម្អិត|Mga detalye',
  history:'Verlauf|History|Історія|履歴|Historique|Cronologia|Riwayat|السجل|기록|Historik|Histórico|Geschiedenis|ประวัติ|ប្រវត្តិ|Kasaysayan',
  driver:'Fahrer|Driver|Машиніст|運転手|Conducteur|Conducente|Masinis|السائق|운전사|Förare|Maquinista|Bestuurder|คนขับ|អ្នកបើកបរ|Drayber',
  team:'Team|Team|Команда|チーム|Équipe|Squadra|Tim|الفريق|팀|Lag|Equipa|Team|ทีม|ក្រុម|Koponan',
  handover:'Übergabe|Handover|Передача|引き継ぎ|Relève|Consegne|Serah terima|التسليم|인수인계|Överlämning|Passagem|Overdracht|ส่งต่อหน้าที่|ប្រគល់វេន|Pagpapasa',
  noResults:'Keine Treffer|No matches|Збігів немає|該当なし|Aucun résultat|Nessun risultato|Tidak ada hasil|لا نتائج|결과 없음|Inga träffar|Sem resultados|Geen resultaten|ไม่พบผลลัพธ์|គ្មានលទ្ធផល|Walang resulta',
  loadedOnly:'Nur geladene Daten|Loaded data only|Лише завантажені дані|読み込み済みのデータのみ|Données chargées uniquement|Solo dati caricati|Hanya data yang dimuat|البيانات المحمّلة فقط|불러온 데이터만|Endast hämtade uppgifter|Só dados carregados|Alleen geladen gegevens|เฉพาะข้อมูลที่โหลดแล้ว|តែទិន្នន័យដែលបានផ្ទុក|Na-load na datos lamang',
  finding:'Suche läuft …|Searching …|Пошук …|検索中…|Recherche…|Ricerca…|Mencari …|جارٍ البحث…|검색 중…|Söker …|A procurar…|Zoeken…|กำลังค้นหา…|កំពុងស្វែងរក…|Naghahanap…',
  moreResults:'Weitere Treffer|More results|Більше результатів|さらに表示|Plus de résultats|Altri risultati|Hasil lain|نتائج إضافية|결과 더 보기|Fler träffar|Mais resultados|Meer resultaten|ผลลัพธ์เพิ่มเติม|លទ្ធផលបន្ថែម|Higit pang resulta',
  clear:'Suche löschen|Clear search|Очистити пошук|検索をクリア|Effacer la recherche|Cancella ricerca|Hapus pencarian|مسح البحث|검색 지우기|Rensa sökning|Limpar pesquisa|Zoekopdracht wissen|ล้างการค้นหา|សម្អាតការស្វែងរក|Burahin ang paghahanap',
  compare:'Gruppen vergleichen|Compare groups|Порівняння груп|グループ比較|Comparer les groupes|Confronta gruppi|Bandingkan grup|مقارنة المجموعات|그룹 비교|Jämför grupper|Comparar grupos|Groepen vergelijken|เปรียบเทียบกลุ่ม|ប្រៀបធៀបក្រុម|Ihambing ang mga grupo',
  rewards:'Vergaben|Rewards|Нагороди|報酬|Récompenses|Premi|Hadiah|المكافآت|보상|Belöningar|Prémios|Beloningen|รางวัล|រង្វាន់|Gantimpala',
  noPriority:'Keine dringenden Aufgaben gemeldet.|No urgent tasks reported.|Термінових завдань немає.|緊急のタスクはありません。|Aucune tâche urgente signalée.|Nessun compito urgente segnalato.|Tidak ada tugas mendesak yang dilaporkan.|لا توجد مهام عاجلة مُبلّغ عنها.|보고된 긴급 과제가 없습니다.|Inga brådskande uppgifter rapporterade.|Sem tarefas urgentes comunicadas.|Geen dringende taken gemeld.|ไม่มีรายงานงานเร่งด่วน|គ្មានកិច្ចការបន្ទាន់ដែលបានរាយការណ៍ទេ។|Walang naiulat na agarang gawain.',
  vsLow:'Mehrfach unter Tagesziel|Repeatedly below daily target|Кілька разів нижче денної цілі|複数日で目標未達|Objectif quotidien manqué plusieurs fois|Più volte sotto l’obiettivo giornaliero|Berulang kali di bawah target harian|أقل من الهدف اليومي عدة مرات|여러 날 일일 목표 미달|Upprepat under dagsmålet|Várias vezes abaixo da meta diária|Meermaals onder dagdoel|ต่ำกว่าเป้ารายวันหลายครั้ง|ក្រោមគោលដៅប្រចាំថ្ងៃជាច្រើនដង|Paulit-ulit na kulang sa pang-araw-araw na target',
  giftsLow:'Unter Wochenziel|Below weekly target|Нижче тижневої цілі|週間目標未達|Sous l’objectif hebdomadaire|Sotto l’obiettivo settimanale|Di bawah target mingguan|أقل من الهدف الأسبوعي|주간 목표 미달|Under veckomålet|Abaixo da meta semanal|Onder weekdoel|ต่ำกว่าเป้ารายสัปดาห์|ក្រោមគោលដៅប្រចាំសប្តាហ៍|Kulang sa lingguhang target',
};
export const OFFICER_ROWS=Object.fromEntries(Object.entries(rows).map(([key,row])=>[key,row.split('|')]));
export function officerCopy(lang) {
  const pos=OFFICER_LANGUAGES.indexOf(lang);
  const own=key=>OFFICER_ROWS[key]?.[pos<0?0:pos];
  const fixed={
    duelLeague:duelCopy(lang).title,opponentIntel:opponentCopy(lang).title,
    weeklyReport:archiveTitle('weeklyReport',lang),allianceTrends:archiveTitle('allianceTrends',lang),
    lwImport:'LW Import',duel:'VS',trainVip:translateOfficerText('Züge',lang)+' & VIP'
  };
  return key=>own(key)??fixed[key]??translateOfficerText(labels[key]||key,lang);
}
