import { localizeTerms } from './terminology.js';
const COPY = {
  de:{
    section:'Allianz & Events', title:'Alliance Train: Gold, Tickets & bester Loot',
    intro:'Wenn du die Einladung annimmst, gehört der Zug für diese Fahrt dir. Du hast danach 4 Stunden Zeit, ihn mit gespendeten Tickets so stark wie möglich zu machen.',
    whereTitle:'Wo du was findest', whereTickets:'Tickets einsammeln: unten rechts', whereRefresh:'Zug neu würfeln: Refresh unten mittig', whereSave:'Besten Stand sichern: Save links',
    goldTitle:'Zuerst Gold erreichen', goldBody:'Drücke Refresh 5-mal möglichst schnell. Nach dem fünften Refresh wird der Zug Gold. Erst dann siehst du das Train Rating, kannst den Zug speichern und die Allianz weiß, wo sie sich anstellen soll.',
    improveTitle:'Über die 4 Stunden weiter verbessern', improveBody:'Allianzmitglieder spenden währenddessen weitere Tickets. Schau regelmäßig rein, sammle neue Tickets ein und verbessere den Zug schrittweise statt alles sofort zu verbrauchen.',
    saveTitle:'Immer den besten Zug speichern', saveBody:'Sobald der Zug Gold ist, speichere deinen besten Stand. Ist ein neuer Refresh besser, speichere ihn. Ist er schlechter, lade den zuvor gespeicherten Zug wieder. So verlierst du deinen besten Stand nicht.',
    targetTitle:'Ziel', targetBody:'Versuche mindestens 50.000 Train Rating zu erreichen. Höher ist immer besser. Ein höheres Rating bedeutet bessere Belohnungen für die Allianz. Als Zugbesitzer erhältst du am Ende die Belohnungen aller Waggons.',
    lastTitle:'Letzte Stunde', lastBody:'Prüfe den Zug in der letzten Stunde vor Abfahrt unbedingt noch einmal. Dann stellen sich oft viele Mitglieder an und spenden weitere Tickets. Nutze diese letzten Tickets für einen finalen Push.',
    rule:'Merksatz: 5x Refresh bis Gold → Tickets sammeln → besten Zug speichern → weiter verbessern → letzte Stunde nochmal prüfen.'
  },
  en:{
    section:'Alliance & Events', title:'Alliance Train: Gold, tickets & best loot',
    intro:'Once you accept the invitation, the train is yours for that trip. You then have 4 hours to improve it as much as possible with donated tickets.',
    whereTitle:'Where to tap', whereTickets:'Collect donated tickets: bottom right', whereRefresh:'Reroll the train: Refresh at the bottom centre', whereSave:'Keep your best setup: Save on the left',
    goldTitle:'Reach Gold first', goldBody:'Press Refresh 5 times as quickly as possible. After the fifth refresh the train becomes Gold. Only then is the Train Rating visible, you can save the setup, and alliance members know where to queue.',
    improveTitle:'Keep improving during the 4 hours', improveBody:'Alliance members will keep donating tickets. Check back regularly, collect new tickets and improve the train step by step instead of spending everything immediately.',
    saveTitle:'Always save your best train', saveBody:'Once the train is Gold, save your best setup. If a new refresh is better, save it. If it is worse, restore the previous saved train. This way you never lose your best result.',
    targetTitle:'Target', targetBody:'Aim for at least 50,000 Train Rating whenever possible. Higher is always better. A higher rating means better rewards for the alliance, and the train owner receives the rewards from every wagon at the end.',
    lastTitle:'Final hour', lastBody:'Check the train again during the final hour before departure. Many members queue and donate extra tickets then. Use those last tickets for one final push.',
    rule:'Remember: 5x Refresh to Gold → collect tickets → save the best train → keep improving → check again in the final hour.'
  },
  uk:{
    section:'Альянс і події', title:'Alliance Train: Gold, квитки та найкращий лут',
    intro:'Після прийняття запрошення поїзд належить тобі на цю поїздку. Далі є 4 години, щоб максимально покращити його за донатні квитки.',
    whereTitle:'Де що натискати', whereTickets:'Забрати квитки: внизу праворуч', whereRefresh:'Оновити поїзд: Refresh внизу по центру', whereSave:'Зберегти найкращий варіант: Save ліворуч',
    goldTitle:'Спочатку зроби Gold', goldBody:'Натисни Refresh 5 разів якомога швидше. Після п’ятого оновлення поїзд стане Gold. Лише тоді видно Train Rating, можна зберігати склад і союзники розуміють, куди ставати в чергу.',
    improveTitle:'Покращуй протягом 4 годин', improveBody:'Учасники альянсу продовжують донатити квитки. Регулярно перевіряй, забирай нові квитки й покращуй поїзд поступово.',
    saveTitle:'Завжди зберігай найкращий поїзд', saveBody:'Коли поїзд Gold, збережи найкращий варіант. Якщо новий Refresh кращий, збережи його. Якщо гірший, віднови попередній.',
    targetTitle:'Ціль', targetBody:'Намагайся мати щонайменше 50 000 Train Rating. Чим вище, тим краще нагороди для альянсу. Власник поїзда отримує нагороди з усіх вагонів.',
    lastTitle:'Остання година', lastBody:'Обов’язково перевір поїзд в останню годину. У цей час багато гравців стають у чергу й донатять додаткові квитки.',
    rule:'Пам’ятка: 5x Refresh до Gold → зібрати квитки → зберегти найкраще → далі покращувати → ще раз перевірити в останню годину.'
  },
  ja:{
    section:'同盟・イベント', title:'Alliance Train：Gold・Tickets・最高報酬',
    intro:'招待を承認すると、その便のTrain担当になります。出発まで4時間あり、寄付されたTicketsでできるだけRatingを上げます。',
    whereTitle:'ボタン位置', whereTickets:'寄付Tickets回収：右下', whereRefresh:'Train更新：下中央のRefresh', whereSave:'最高状態保存：左のSave',
    goldTitle:'まずGoldにする', goldBody:'Refreshをできるだけ早く5回押します。5回目でTrainがGoldになります。Gold後にTrain Ratingが表示され、保存と同盟メンバーのQueueがしやすくなります。',
    improveTitle:'4時間ずっと改善', improveBody:'同盟メンバーはその間もTicketsを寄付します。定期的に確認して回収し、一気に使い切らず少しずつ改善します。',
    saveTitle:'常に最高のTrainを保存', saveBody:'Goldになったら最高状態をSave。新しいRefreshが良ければ保存、悪ければ保存済みTrainを復元します。',
    targetTitle:'目標', targetBody:'可能ならTrain Rating 50,000以上を目標に。高いほど同盟全体の報酬が良くなり、Train ownerは最後に全Wagonの報酬を受け取ります。',
    lastTitle:'出発前の最後の1時間', lastBody:'最後の1時間でもう一度確認してください。この時間はQueue参加と追加寄付が増えやすく、最後の更新チャンスです。',
    rule:'覚え方：5x RefreshでGold → Tickets回収 → 最高TrainをSave → 改善継続 → 最後の1時間に再確認。'
  },  fr:{
    section:'Alliance & événements', title:'Alliance Train : Gold, tickets et meilleur butin',
    intro:'Après avoir accepté l’invitation, le train est à toi pour ce trajet. Tu as ensuite 4 heures pour l’améliorer au maximum avec les tickets donnés.',
    whereTitle:'Où appuyer', whereTickets:'Récupérer les tickets : en bas à droite', whereRefresh:'Relancer le train : Refresh en bas au centre', whereSave:'Garder le meilleur train : Save à gauche',
    goldTitle:'Passe d’abord le train en Gold', goldBody:'Appuie sur Refresh 5 fois aussi vite que possible. Au cinquième refresh, le train devient Gold. Ensuite seulement le Train Rating apparaît, tu peux sauvegarder et les membres savent où faire la queue.',
    improveTitle:'Continue pendant les 4 heures', improveBody:'Les membres continuent de donner des tickets. Reviens régulièrement, récupère-les et améliore le train progressivement.',
    saveTitle:'Sauvegarde toujours le meilleur train', saveBody:'Une fois Gold, sauvegarde ton meilleur train. Si le nouveau refresh est meilleur, sauvegarde-le. S’il est moins bon, restaure le train précédent.',
    targetTitle:'Objectif', targetBody:'Vise au moins 50 000 de Train Rating si possible. Plus haut est toujours mieux. Le rating améliore les récompenses de l’alliance et le propriétaire reçoit les récompenses de tous les wagons.',
    lastTitle:'Dernière heure', lastBody:'Vérifie encore le train pendant la dernière heure avant le départ. Beaucoup de membres font la queue et donnent des tickets supplémentaires à ce moment-là.',
    rule:'À retenir : 5x Refresh jusqu’à Gold → récupérer les tickets → sauvegarder le meilleur → continuer à améliorer → vérifier la dernière heure.'
  },
  it:{
    section:'Alleanza & eventi', title:'Alliance Train: Gold, ticket e loot migliore',
    intro:'Quando accetti l’invito, il treno diventa tuo per quella corsa. Hai poi 4 ore per migliorarlo il più possibile con i ticket donati.',
    whereTitle:'Dove premere', whereTickets:'Raccogli ticket: in basso a destra', whereRefresh:'Cambia treno: Refresh in basso al centro', whereSave:'Salva il migliore: Save a sinistra',
    goldTitle:'Prima portalo a Gold', goldBody:'Premi Refresh 5 volte il più velocemente possibile. Dopo il quinto refresh il treno diventa Gold. Solo allora appare il Train Rating, puoi salvare e i membri sanno dove mettersi in coda.',
    improveTitle:'Continua a migliorare per 4 ore', improveBody:'I membri continuano a donare ticket. Controlla regolarmente, raccogli i nuovi ticket e migliora il treno gradualmente.',
    saveTitle:'Salva sempre il treno migliore', saveBody:'Quando è Gold, salva il setup migliore. Se il nuovo refresh è migliore, salvalo. Se è peggiore, ripristina il treno salvato.',
    targetTitle:'Obiettivo', targetBody:'Punta ad almeno 50.000 Train Rating quando possibile. Più alto è, meglio è. Il rating aumenta le ricompense dell’alleanza e il proprietario riceve le ricompense di tutti i vagoni.',
    lastTitle:'Ultima ora', lastBody:'Controlla di nuovo il treno nell’ultima ora prima della partenza. Spesso arrivano più code e più ticket donati.',
    rule:'Ricorda: 5x Refresh fino a Gold → raccogli ticket → salva il migliore → continua a migliorare → ricontrolla nell’ultima ora.'
  },
  id:{
    section:'Aliansi & Event', title:'Alliance Train: Gold, tiket & loot terbaik',
    intro:'Setelah menerima undangan, kereta menjadi milikmu untuk perjalanan itu. Kamu punya 4 jam untuk meningkatkan kereta dengan tiket donasi.',
    whereTitle:'Lokasi tombol', whereTickets:'Ambil tiket: kanan bawah', whereRefresh:'Ganti kereta: Refresh di tengah bawah', whereSave:'Simpan setup terbaik: Save di kiri',
    goldTitle:'Jadikan Gold terlebih dahulu', goldBody:'Tekan Refresh 5 kali secepat mungkin. Setelah refresh kelima, kereta menjadi Gold. Baru setelah itu Train Rating terlihat, setup bisa disimpan, dan anggota tahu tempat antre.',
    improveTitle:'Terus tingkatkan selama 4 jam', improveBody:'Anggota aliansi akan terus menyumbang tiket. Cek secara berkala, ambil tiket baru, dan tingkatkan kereta sedikit demi sedikit.',
    saveTitle:'Selalu simpan kereta terbaik', saveBody:'Setelah Gold, simpan setup terbaik. Jika refresh baru lebih bagus, simpan. Jika lebih buruk, kembalikan kereta yang sebelumnya disimpan.',
    targetTitle:'Target', targetBody:'Usahakan minimal 50.000 Train Rating. Semakin tinggi semakin baik. Rating lebih tinggi memberi hadiah aliansi lebih baik dan pemilik kereta mendapat hadiah dari semua wagon.',
    lastTitle:'Satu jam terakhir', lastBody:'Cek lagi kereta pada satu jam terakhir sebelum berangkat. Banyak anggota mulai antre dan menyumbang tiket tambahan pada waktu ini.',
    rule:'Ingat: 5x Refresh sampai Gold → ambil tiket → simpan kereta terbaik → terus tingkatkan → cek lagi pada satu jam terakhir.'
  }
};
const EXTRA = {
  ar:{
    section:'التحالف والفعاليات',title:'قطار التحالف: Gold والتذاكر وأفضل الغنائم',
    intro:'بعد قبول الدعوة يصبح القطار لك في هذه الرحلة. لديك 4 ساعات لتحسينه قدر الإمكان باستخدام التذاكر التي يتبرع بها أعضاء التحالف.',
    whereTitle:'أماكن الأزرار',whereTickets:'استلام التذاكر المتبرع بها: أسفل اليمين',whereRefresh:'تغيير القطار: زر Refresh أسفل المنتصف',whereSave:'حفظ أفضل إعداد: زر Save على اليسار',
    goldTitle:'اجعل القطار Gold أولاً',goldBody:'اضغط Refresh خمس مرات بأسرع ما يمكن. بعد المرة الخامسة يصبح القطار Gold. عندها فقط يظهر Train Rating ويمكنك حفظ الإعداد ويعرف أعضاء التحالف أين يصطفون.',
    improveTitle:'واصل التحسين خلال 4 ساعات',improveBody:'سيواصل أعضاء التحالف التبرع بالتذاكر. عد بانتظام، اجمع التذاكر الجديدة وحسّن القطار تدريجياً بدلاً من إنفاق كل شيء فوراً.',
    saveTitle:'احفظ دائماً أفضل قطار',saveBody:'بعد وصول القطار إلى Gold احفظ أفضل إعداد. إذا كان Refresh الجديد أفضل فاحفظه، وإذا كان أسوأ فأعد القطار المحفوظ سابقاً.',
    targetTitle:'الهدف',targetBody:'حاول الوصول إلى Train Rating لا يقل عن 50,000. كلما ارتفع كان أفضل. التقييم الأعلى يعني مكافآت أفضل للتحالف، ومالك القطار يحصل في النهاية على مكافآت جميع العربات.',
    lastTitle:'الساعة الأخيرة',lastBody:'تحقق من القطار مرة أخرى في الساعة الأخيرة قبل الانطلاق. غالباً ما يزداد الاصطفاف والتبرع بالتذاكر في هذا الوقت، وهي فرصتك الأخيرة لرفع التقييم.',
    rule:'تذكّر: 5x Refresh حتى Gold → اجمع التذاكر → احفظ أفضل قطار → واصل التحسين → تحقق مرة أخرى في الساعة الأخيرة.'
  },
  ko:{
    section:'연맹 & 이벤트',title:'Alliance Train: Gold, 티켓, 최고 보상',
    intro:'초대를 수락하면 해당 운행의 열차가 본인 소유가 됩니다. 출발 전 4시간 동안 연맹원이 기부한 티켓으로 최대한 높은 등급을 만들어야 합니다.',
    whereTitle:'버튼 위치',whereTickets:'기부 티켓 수령: 오른쪽 아래',whereRefresh:'열차 변경: 아래 가운데 Refresh',whereSave:'최고 상태 저장: 왼쪽 Save',
    goldTitle:'먼저 Gold 만들기',goldBody:'Refresh를 가능한 빨리 5번 누르세요. 다섯 번째 Refresh 후 열차가 Gold가 됩니다. 그때부터 Train Rating이 보이고 저장할 수 있으며 연맹원이 어디에 대기해야 하는지 알 수 있습니다.',
    improveTitle:'4시간 동안 계속 개선',improveBody:'연맹원은 계속 티켓을 기부합니다. 자주 확인해 새 티켓을 받고 한 번에 모두 쓰지 말고 단계적으로 열차를 개선하세요.',
    saveTitle:'항상 최고 열차 저장',saveBody:'Gold가 되면 가장 좋은 상태를 저장하세요. 새 Refresh가 더 좋으면 저장하고, 더 나쁘면 이전에 저장한 열차를 복원하세요.',
    targetTitle:'목표',targetBody:'가능하면 Train Rating 50,000 이상을 목표로 하세요. 높을수록 연맹 보상이 좋아지고, 열차 소유자는 마지막에 모든 객차의 보상을 받습니다.',
    lastTitle:'마지막 1시간',lastBody:'출발 전 마지막 1시간에는 반드시 다시 확인하세요. 이때 대기 인원과 추가 티켓 기부가 늘어 최종 상승 기회가 생깁니다.',
    rule:'기억: 5x Refresh로 Gold → 티켓 수령 → 최고 열차 저장 → 계속 개선 → 마지막 1시간에 재확인.'
  },
  sv:{
    section:'Allians & event',title:'Alliance Train: Gold, biljetter och bästa loot',
    intro:'När du accepterar inbjudan blir tåget ditt för den resan. Du har sedan 4 timmar på dig att förbättra det så mycket som möjligt med donerade biljetter.',
    whereTitle:'Var du trycker',whereTickets:'Hämta donerade biljetter: nere till höger',whereRefresh:'Byt tåget: Refresh längst ned i mitten',whereSave:'Spara bästa setup: Save till vänster',
    goldTitle:'Gör tåget Gold först',goldBody:'Tryck Refresh 5 gånger så snabbt som möjligt. Efter den femte refreshen blir tåget Gold. Först då syns Train Rating, du kan spara och alliansmedlemmar vet var de ska köa.',
    improveTitle:'Fortsätt förbättra under 4 timmar',improveBody:'Alliansmedlemmar fortsätter donera biljetter. Titta in regelbundet, hämta nya biljetter och förbättra tåget stegvis i stället för att använda allt direkt.',
    saveTitle:'Spara alltid bästa tåget',saveBody:'När tåget är Gold sparar du din bästa setup. Är en ny refresh bättre sparar du den. Är den sämre återställer du det tidigare sparade tåget.',
    targetTitle:'Mål',targetBody:'Sikta på minst 50 000 Train Rating när det går. Högre är alltid bättre. Högre rating ger bättre belöningar till alliansen och tågägaren får belöningar från alla vagnar.',
    lastTitle:'Sista timmen',lastBody:'Kontrollera tåget igen under sista timmen före avgång. Då köar ofta fler medlemmar och donerar extra biljetter, vilket ger en sista chans att höja ratingen.',
    rule:'Kom ihåg: 5x Refresh till Gold → hämta biljetter → spara bästa tåget → fortsätt förbättra → kontrollera igen sista timmen.'
  },
  pt:{
    section:'Aliança & eventos',title:'Alliance Train: Gold, bilhetes e melhor loot',
    intro:'Depois de aceitares o convite, o comboio fica contigo nessa viagem. Tens 4 horas para o melhorar o máximo possível com os bilhetes doados pela aliança.',
    whereTitle:'Onde tocar',whereTickets:'Recolher bilhetes doados: canto inferior direito',whereRefresh:'Trocar o comboio: Refresh em baixo ao centro',whereSave:'Guardar a melhor versão: Save à esquerda',
    goldTitle:'Primeiro põe o comboio em Gold',goldBody:'Carrega em Refresh 5 vezes o mais rápido possível. Depois do quinto refresh o comboio fica Gold. Só então aparece o Train Rating, podes guardar e os membros sabem onde entrar na fila.',
    improveTitle:'Continua a melhorar durante as 4 horas',improveBody:'Os membros continuam a doar bilhetes. Volta regularmente, recolhe os novos bilhetes e melhora o comboio aos poucos em vez de gastar tudo logo.',
    saveTitle:'Guarda sempre o melhor comboio',saveBody:'Quando estiver Gold, guarda a melhor configuração. Se o novo refresh for melhor, guarda-o. Se for pior, recupera o comboio que tinhas guardado.',
    targetTitle:'Objetivo',targetBody:'Tenta chegar pelo menos a 50 000 de Train Rating. Quanto mais alto, melhor. Um rating maior dá melhores recompensas à aliança e o dono do comboio recebe no fim as recompensas de todas as carruagens.',
    lastTitle:'Última hora',lastBody:'Volta a verificar o comboio na última hora antes da partida. É quando muitos membros entram na fila e doam bilhetes extra, dando-te uma última oportunidade para aumentar o rating.',
    rule:'Lembra-te: 5x Refresh até Gold → recolher bilhetes → guardar o melhor comboio → continuar a melhorar → verificar novamente na última hora.'
  },
  nl:{
    section:'Alliantie & events',title:'Alliance Train: Gold, tickets en beste loot',
    intro:'Zodra je de uitnodiging accepteert, is de trein voor die rit van jou. Daarna heb je 4 uur om hem met gedoneerde tickets zo goed mogelijk te maken.',
    whereTitle:'Waar je moet tikken',whereTickets:'Gedoneerde tickets ophalen: rechtsonder',whereRefresh:'Trein verversen: Refresh onderaan in het midden',whereSave:'Beste setup bewaren: Save links',
    goldTitle:'Maak de trein eerst Gold',goldBody:'Druk zo snel mogelijk 5 keer op Refresh. Na de vijfde refresh wordt de trein Gold. Pas dan zie je de Train Rating, kun je opslaan en weten alliantieleden waar ze moeten aansluiten.',
    improveTitle:'Blijf gedurende 4 uur verbeteren',improveBody:'Alliantieleden blijven tickets doneren. Kijk regelmatig terug, haal nieuwe tickets op en verbeter de trein stap voor stap in plaats van alles meteen te gebruiken.',
    saveTitle:'Bewaar altijd je beste trein',saveBody:'Zodra de trein Gold is, sla je beste setup op. Is een nieuwe refresh beter, sla hem op. Is hij slechter, herstel dan de eerder opgeslagen trein.',
    targetTitle:'Doel',targetBody:'Mik waar mogelijk op minstens 50.000 Train Rating. Hoger is altijd beter. Een hogere rating geeft betere alliantiebeloningen en de treineigenaar krijgt aan het einde de beloningen van alle wagons.',
    lastTitle:'Laatste uur',lastBody:'Controleer de trein in het laatste uur voor vertrek nog een keer. Dan sluiten vaak veel leden aan en worden extra tickets gedoneerd, waardoor je nog één kans krijgt om de rating te verhogen.',
    rule:'Onthoud: 5x Refresh tot Gold → tickets ophalen → beste trein opslaan → blijven verbeteren → in het laatste uur opnieuw controleren.'
  },
  th:{
    section:'พันธมิตร & กิจกรรม',title:'Alliance Train: Gold, ตั๋ว และรางวัลที่ดีที่สุด',
    intro:'เมื่อรับคำเชิญแล้ว รถไฟจะเป็นของคุณสำหรับรอบนั้น จากนั้นมีเวลา 4 ชั่วโมงเพื่ออัปเกรดให้ดีที่สุดด้วยตั๋วที่สมาชิกพันธมิตรบริจาค.',
    whereTitle:'ตำแหน่งปุ่ม',whereTickets:'รับตั๋วที่บริจาค: มุมขวาล่าง',whereRefresh:'เปลี่ยนรถไฟ: ปุ่ม Refresh ตรงกลางด้านล่าง',whereSave:'บันทึกชุดที่ดีที่สุด: ปุ่ม Save ด้านซ้าย',
    goldTitle:'ทำให้เป็น Gold ก่อน',goldBody:'กด Refresh 5 ครั้งให้เร็วที่สุด หลังครั้งที่ 5 รถไฟจะเป็น Gold จากนั้นจึงจะเห็น Train Rating สามารถบันทึกได้ และสมาชิกพันธมิตรจะรู้ว่าต้องเข้าคิวตรงไหน.',
    improveTitle:'ปรับปรุงต่อเนื่องตลอด 4 ชั่วโมง',improveBody:'สมาชิกจะบริจาคตั๋วเพิ่มเรื่อย ๆ กลับมาตรวจเป็นระยะ รับตั๋วใหม่ และค่อย ๆ ปรับปรุงรถไฟแทนการใช้ทั้งหมดทันที.',
    saveTitle:'บันทึกรถไฟที่ดีที่สุดเสมอ',saveBody:'เมื่อเป็น Gold แล้วให้บันทึกชุดที่ดีที่สุด ถ้า Refresh ใหม่ดีกว่าให้บันทึก ถ้าแย่กว่าให้เรียกคืนรถไฟที่บันทึกไว้ก่อนหน้า.',
    targetTitle:'เป้าหมาย',targetBody:'พยายามให้ได้ Train Rating อย่างน้อย 50,000 ยิ่งสูงยิ่งดี เพราะรางวัลของพันธมิตรจะดีขึ้น และเจ้าของรถไฟจะได้รับรางวัลจากทุกตู้เมื่อจบรอบ.',
    lastTitle:'ชั่วโมงสุดท้าย',lastBody:'ตรวจรถไฟอีกครั้งในชั่วโมงสุดท้ายก่อนออกเดินทาง ช่วงนี้มักมีสมาชิกเข้าคิวและบริจาคตั๋วเพิ่ม จึงเป็นโอกาสสุดท้ายในการดัน Rating.',
    rule:'จำง่าย ๆ: 5x Refresh จน Gold → รับตั๋ว → บันทึกรถไฟที่ดีที่สุด → ปรับปรุงต่อ → ตรวจอีกครั้งในชั่วโมงสุดท้าย.'
  },
  km:{
    section:'សម្ព័ន្ធ & ព្រឹត្តិការណ៍',title:'Alliance Train: Gold, tickets និងរង្វាន់ល្អបំផុត',
    intro:'ពេលអ្នកទទួលការអញ្ជើញ រថភ្លើងនោះជារបស់អ្នកសម្រាប់ដំណើរនោះ។ បន្ទាប់មកអ្នកមាន 4 ម៉ោងដើម្បីធ្វើឱ្យវាល្អបំផុតដោយប្រើ tickets ដែលសមាជិកសម្ព័ន្ធបរិច្ចាគ។',
    whereTitle:'កន្លែងចុច',whereTickets:'ប្រមូល tickets: ខាងក្រោមស្តាំ',whereRefresh:'ប្ដូររថភ្លើង: Refresh កណ្ដាលខាងក្រោម',whereSave:'រក្សាទុក setup ល្អបំផុត: Save ខាងឆ្វេង',
    goldTitle:'ធ្វើឱ្យរថភ្លើងជា Gold មុន',goldBody:'ចុច Refresh 5 ដងឱ្យលឿនតាមដែលអាចធ្វើបាន។ បន្ទាប់ពីលើកទី 5 រថភ្លើងនឹងក្លាយជា Gold។ ពេលនោះទើបឃើញ Train Rating អាច Save ហើយសមាជិកសម្ព័ន្ធដឹងកន្លែងចូលជួរ។',
    improveTitle:'បន្តកែលម្អក្នុងរយៈពេល 4 ម៉ោង',improveBody:'សមាជិកសម្ព័ន្ធនឹងបន្តបរិច្ចាគ tickets។ ចូលមើលជាប្រចាំ ប្រមូល tickets ថ្មី ហើយកែលម្អរថភ្លើងបន្តិចម្តងៗ។',
    saveTitle:'Save រថភ្លើងល្អបំផុតជានិច្ច',saveBody:'ពេលរថភ្លើងជា Gold សូម Save setup ល្អបំផុត។ បើ Refresh ថ្មីល្អជាង សូម Save វា។ បើអាក្រក់ជាង សូម restore រថភ្លើងដែលបាន Save មុន។',
    targetTitle:'គោលដៅ',targetBody:'ព្យាយាមឱ្យបាន Train Rating យ៉ាងហោចណាស់ 50,000។ កាន់តែខ្ពស់កាន់តែល្អ ព្រោះរង្វាន់សម្ព័ន្ធកាន់តែល្អ ហើយម្ចាស់រថភ្លើងទទួលរង្វាន់ពី wagon ទាំងអស់នៅចុងដំណើរ។',
    lastTitle:'ម៉ោងចុងក្រោយ',lastBody:'ពិនិត្យរថភ្លើងម្តងទៀតក្នុងម៉ោងចុងក្រោយមុនចេញដំណើរ។ ជាញឹកញាប់មានសមាជិកចូលជួរ និងបរិច្ចាគ tickets បន្ថែមនៅពេលនេះ។',
    rule:'ចងចាំ: 5x Refresh រហូតដល់ Gold → ប្រមូល tickets → Save រថភ្លើងល្អបំផុត → បន្តកែលម្អ → ពិនិត្យម្តងទៀតក្នុងម៉ោងចុងក្រោយ។'
  },
  fil:{
    section:'Alliance & Events',title:'Alliance Train: Gold, tickets at best loot',
    intro:'Kapag tinanggap mo ang imbitasyon, iyo ang tren para sa biyahe na iyon. May 4 oras ka para pagandahin ito gamit ang mga ticket na dine-donate ng alliance.',
    whereTitle:'Saan pipindot',whereTickets:'Kunin ang donated tickets: ibabang kanan',whereRefresh:'Palitan ang tren: Refresh sa ibabang gitna',whereSave:'I-save ang best setup: Save sa kaliwa',
    goldTitle:'Gawing Gold muna',goldBody:'Pindutin ang Refresh nang 5 beses nang mabilis hangga’t kaya. Pagkatapos ng ikalimang refresh, magiging Gold ang tren. Saka lang makikita ang Train Rating, puwedeng mag-save, at alam ng alliance kung saan pipila.',
    improveTitle:'Patuloy na pagandahin sa loob ng 4 oras',improveBody:'Patuloy na magdo-donate ng tickets ang alliance members. Balikan ito nang regular, kunin ang bagong tickets at unti-unting pagandahin ang tren sa halip na ubusin agad ang lahat.',
    saveTitle:'Laging i-save ang best train',saveBody:'Kapag Gold na, i-save ang best setup. Kung mas maganda ang bagong refresh, i-save ito. Kung mas pangit, ibalik ang dating naka-save na tren.',
    targetTitle:'Target',targetBody:'Kung kaya, targetin ang hindi bababa sa 50,000 Train Rating. Mas mataas ay mas maganda. Mas mataas na rating ay mas magandang rewards para sa alliance, at makukuha ng train owner ang rewards mula sa lahat ng wagon sa dulo.',
    lastTitle:'Huling oras',lastBody:'I-check ulit ang tren sa huling oras bago umalis. Dito madalas dumadami ang pumipila at nagdo-donate ng extra tickets, kaya may huling pagkakataon para taasan ang rating.',
    rule:'Tandaan: 5x Refresh hanggang Gold → kunin ang tickets → i-save ang best train → patuloy na pagandahin → i-check ulit sa huling oras.'
  }
};
const participation={
  de:'3 Tickets pro Teilnehmer', en:'3 tickets per participant', uk:'3 квитки на учасника',
  ja:'参加者1人につきチケット3枚', fr:'3 tickets par participant', it:'3 biglietti per partecipante',
  id:'3 tiket per peserta', ar:'٣ تذاكر لكل مشارك', ko:'참가자 1인당 티켓 3장',
  sv:'3 biljetter per deltagare', pt:'3 bilhetes por participante', nl:'3 tickets per deelnemer',
  th:'ตั๋ว 3 ใบต่อผู้เข้าร่วม', km:'សំបុត្រ ៣ សន្លឹកក្នុងមួយនាក់', fil:'3 tiket bawat kalahok'
};
const row=(lang,key)=>localizeTerms(COPY[lang]?.[key] ?? EXTRA[lang]?.[key] ?? COPY.en[key],lang);
export const TRAIN_GUIDE_SEARCH='train gold refresh tickets donated save load loot rating 50000 50k queue wagon invitation';
export const trainGuideTitle=lang=>row(lang,'title');
export const trainGuideSectionTitle=lang=>row(lang,'section');

export function trainGuideHtml(lang,escape){
  const e=escape;
  const step=(title,body)=>`<section class="train-step"><h4>${e(title)}</h4><p>${e(body)}</p></section>`;
  const alt=`${row(lang,'title')}. ${row(lang,'whereSave')}. ${row(lang,'whereRefresh')}. ${row(lang,'whereTickets')}.`;
  const figure=`<figure class="train-guide__figure">
    <a href="/assets/member/train-guide-ui.webp" target="_blank" rel="noopener" aria-label="${e(alt)}">
      <img src="/assets/member/train-guide-ui.webp" width="360" height="781" loading="lazy" decoding="async" alt="${e(alt)}">
    </a>
    <figcaption><strong>${e(row(lang,'whereTitle'))}</strong><span>${e(row(lang,'whereSave'))} · ${e(row(lang,'whereRefresh'))} · ${e(row(lang,'whereTickets'))}</span></figcaption>
  </figure>`;
  return `<div class="train-guide train-guide--with-image">
    <div class="train-guide__content">
      <p class="train-guide__intro">${e(row(lang,'intro'))}</p>
      <p><strong>${e(participation[lang]??participation.en)}</strong> · 08:00–20:00 (Europe/Berlin)</p>
      <div class="train-guide__where" aria-label="${e(row(lang,'whereTitle'))}">
        <h4>${e(row(lang,'whereTitle'))}</h4>
        <div class="train-guide__tap-grid">
          <div><strong>Tickets</strong><span>${e(row(lang,'whereTickets'))}</span></div>
          <div><strong>Refresh</strong><span>${e(row(lang,'whereRefresh'))}</span></div>
          <div><strong>Save</strong><span>${e(row(lang,'whereSave'))}</span></div>
        </div>
      </div>
      ${step(row(lang,'goldTitle'),row(lang,'goldBody'))}
      ${step(row(lang,'improveTitle'),row(lang,'improveBody'))}
      ${step(row(lang,'saveTitle'),row(lang,'saveBody'))}
      ${step(row(lang,'targetTitle'),row(lang,'targetBody'))}
      ${step(row(lang,'lastTitle'),row(lang,'lastBody'))}
      <aside class="card train-guide__rule"><strong>${e(row(lang,'rule'))}</strong></aside>
    </div>
    ${figure}
  </div>`;
}

export const MEMBER_TRAIN_GUIDE = [
 '🚂 TRAIN GUIDE FOR MEMBERS',
 'Train starts: 08:00–20:00 Berlin time. 3 tickets per participant.',
 'Once you accept my invitation, the train becomes yours. Open the Train menu and collect donated tickets from the bottom-right corner.',
 'STEP 1: MAKE THE TRAIN GOLD',
 'Use the green Refresh button 5 times as quickly as possible. After the fifth refresh the train becomes Gold. Only then is the train rating visible, you can save your setup, and members know where to queue.',
 'STEP 2: IMPROVE THE TRAIN',
 'You have 4 hours before departure. Alliance members will continue donating tickets. Check back regularly, collect new tickets and keep improving the train instead of spending everything at once. Aim for 50,000+ whenever possible. A higher rating means better rewards for the entire alliance. As the train owner you receive the rewards from every wagon at the end of the journey.',
 'SAVE THE BEST TRAIN',
 'Once the train is Gold, use the Save button on the left. If a new train is better, save it. If it is worse, restore your previously saved train. Repeat until departure so you never lose your best setup.',
 'FINAL HOUR',
 'In the last hour before departure, check again and use newly donated tickets. Many members queue and donate extra tickets then.',
 'CHOOSE A VIP',
 'Choose one R3 member (no R4 or R5). Tell your VIP that they can choose 2 wagons and receive their rewards.',
 'Have a great ride, and good luck with your loot, Pirate! ☀️'
].join('\n\n');
