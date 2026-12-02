const examTopics = ['Itsestä kertominen ja aikamuodot','Opiskelusanat','Verbien merkitys ja rektio','Lausetyypit','Nominien taivutus','Sähköpostin kirjoittaminen','Tekstin ymmärtäminen'];
const examTypes = {choice:'Valitse sana',gap:'Kirjoita oikea muoto',sentence:'Muodosta lause',definition:'Selitä suomeksi',writing:'Kirjoita teksti',reading:'Lue ja vastaa'};
const readingPassage = 'Amina opiskeli kotimaassaan kirjanpitoa ja työskenteli kaksi vuotta kaupassa. Suomessa hän on suorittanut suomen kielen kurssin ja osallistunut valmentavaan koulutukseen. Hän hakee ensi keväänä ammattikorkeakouluun. Amina etsii monimuoto-opintoja, koska hän tekee iltaisin töitä. Ennen hakemista hän aikoo keskustella vaihtoehdoista opinto-ohjaajan kanssa.';
const legacyExamItems = [
[6,'reading','Mitä Amina opiskeli kotimaassaan?',null,'Hän opiskeli kirjanpitoa.','Etsi tekstistä, mitä hän opiskeli ennen Suomeen muuttamista.', 'Vastauksessa mainitaan kirjanpito.'],
[6,'reading','Miksi Amina etsii monimuoto-opintoja?',null,'Koska hän tekee iltaisin töitä.','Etsi syytä ilmaiseva koska-lause.', 'Vastauksessa yhdistetään opiskelumuoto ja iltatyö.'],
[6,'reading','Kenen kanssa Amina aikoo keskustella vaihtoehdoista?',['Työnantajan kanssa','Opinto-ohjaajan kanssa','Luokkatoverin kanssa'],'Opinto-ohjaajan kanssa','Katso tekstin viimeinen virke.'],
[0,'gap','Vuonna 2022 minä ___ (valmistua) kokiksi.',['valmistuin'],'valmistuin','Vuonna 2022 on päättynyt ajankohta. Käytä imperfektiä.'],
[0,'gap','Täydennä perfektissä: Olen jo ___ (suorittaa) kielikurssin.',['suorittanut'],'suorittanut','Olen + NUT-partisiippi muodostaa perfektin.'],
[0,'gap','Täydennä pluskvamperfektissä: Kun aloitin kurssin, olin jo ___ (opiskella) suomea vuoden.',['opiskellut'],'opiskellut','Olin + NUT-partisiippi kertoo aiemmasta menneestä tapahtumasta.'],
[1,'choice','Kurssin aikataulu ja oppimistavoitteet löytyvät yleensä kurssin ___.',['hakijamäärästä','palkkavertailusta','kuvauksesta'],'kuvauksesta','Kurssin kuvaus kertoo kurssin sisällöstä ja toteutuksesta.'],
[1,'definition','Selitä omin sanoin, mitä opintopiste tarkoittaa.',null,'Opintopiste kertoo opintojen laajuudesta ja opiskeluun tarvittavasta työmäärästä.','Mitä opintopiste kuvaa?','Mainitse opintojen laajuus tai työmäärä.'],
[1,'definition','Selitä omin sanoin, mitä lähiopetus tarkoittaa.',null,'Lähiopetuksessa opettaja ja opiskelijat ovat samassa paikassa, esimerkiksi luokassa.','Missä opiskelijat ja opettaja ovat?','Kerro, että opetus tapahtuu samassa fyysisessä paikassa.'],
[2,'choice','Jos haluat mukaan kurssille, sinun täytyy ___ sille.',['ilmoittautua','valmistua','selvitä'],'ilmoittautua','Ilmoittautua kurssille tarkoittaa, että antaa nimensä osallistujalistalle.'],
[2,'gap','Osallistuin eilen ___ (verkkoluento).',['verkkoluennolle'],'verkkoluennolle','Osallistua + mihin? Tässä verkkoluento saa päätteen -lle.'],
[2,'gap','Olen kiinnostunut ___ (koulutus).',['koulutuksesta'],'koulutuksesta','Olla kiinnostunut + mistä? Käytä elatiivia.'],
[2,'gap','Pyrin ___ (kehittää) kielitaitoani.',['kehittämään'],'kehittämään','Pyrkiä + MA-infinitiivin illatiivi.'],
[3,'sentence','Tee täytyy-lause: minä / palauttaa / tehtävä / huomenna.',['Minun täytyy palauttaa tehtävä huomenna','Huomenna minun täytyy palauttaa tehtävä','Minun täytyy huomenna palauttaa tehtävä'],'Minun täytyy palauttaa tehtävä huomenna.','Täytyy-lauseessa tekijä on genetiivissä. Tässä yksikön kokonaisobjekti on nominatiivissa.'],
[3,'sentence','Tee kielteinen lause: minä / ei / lukea / raportti / tänään. Käytä preesensiä.',['En lue raporttia tänään','Minä en lue raporttia tänään','Tänään en lue raporttia','Tänään minä en lue raporttia','En tänään lue raporttia','Minä en tänään lue raporttia','En lue tänään raporttia','Minä en lue tänään raporttia'],'En lue raporttia tänään.','Kielteisessä lauseessa objekti on partitiivissa.'],
[3,'sentence','Tee omistuslause: opiskelija / olla / kaksi / kurssi.',['Opiskelijalla on kaksi kurssia'],'Opiskelijalla on kaksi kurssia.','Omistaja on adessiivissa. Kaksi saa jälkeensä yksikön partitiivin.'],
[4,'gap','Kurssilla tarvitaan kaksi ___ (uusi oppikirja).',['uutta oppikirjaa'],'uutta oppikirjaa','Luvun jälkeen sekä adjektiivi että substantiivi ovat yksikön partitiivissa.'],
[4,'gap','Katsoin ___ (opiskelija, monikko) nimet listasta.',['opiskelijoiden','opiskelijoitten'],'opiskelijoiden','Kenen nimet? Käytä monikon genetiiviä.'],
[4,'gap','Kirjastossa on paljon ___ (uusi kirja, monikko).',['uusia kirjoja'],'uusia kirjoja','Paljon + monikon partitiivi, kun tarkoitetaan useita kirjoja.'],
[0,'writing','Kerro itsestäsi 60–90 sanalla. Kerro, mitä opiskelit ja missä työskentelit ennen, mitä olet tehnyt viime aikoina ja mitkä ovat tavoitteesi.',null,'Opiskelin kotimaassani liiketaloutta ja työskentelin sen jälkeen kaupassa kolme vuotta. Työssä opin palvelemaan asiakkaita ja toimimaan ryhmässä. Suomessa olen opiskellut suomea kahdella kurssilla. Tällä hetkellä opiskelen valmentavassa koulutuksessa ja harjoittelen kirjoittamista joka viikko. Ensi keväänä aion hakea ammattikorkeakouluun, koska haluan kehittää osaamistani ja löytää työtä omalta alaltani. Tavoitteeni on myös oppia käyttämään suomea rohkeammin työssä.','Jäsennä teksti kolmeen osaan: ennen, nyt ja tulevaisuudessa.','Tarkista, että mainitset koulutuksen, työkokemuksen ja tavoitteet. Erota valmis mennyt tapahtuma, nykyhetkeen liittyvä kokemus ja tulevaisuuden suunnitelma.'],
[5,'writing','Kirjoita opettajalle sähköposti. Olet poissa ensi tiistaina. Ilmoita poissaolosta, kysy tehtävistä ja kerro, milloin palaat.',null,'Aihe: Poissaolo ensi tiistaina\n\nHei!\n\nEn pääse tunnille ensi tiistaina, koska minulla on lääkäriaika. Voisitko kertoa, mitä tehtäviä minun pitäisi tehdä kotona? Palaan tunnille torstaina.\n\nYstävällisin terveisin\nAmina','Muista otsikko, tervehdys, viestin kolme asiaa ja lopetus.','Tarkista poissaolopäivä, kysymys tehtävistä ja paluupäivä. Käytä asiallista tervehdystä, lopetusta ja nimeä.'],
];
const legacyTrainingItems = [
[0,'gap','Viime vuonna minä ___ (työskennellä) ravintolassa.',['työskentelin'],'työskentelin','Viime vuonna kertoo päättyneestä ajasta.'],
[0,'gap','Täydennä perfektissä: Olen ___ (oppia) paljon tällä kurssilla.',['oppinut'],'oppinut','Muodosta perfekti verbillä olen ja NUT-partisiipilla.'],
[1,'definition','Selitä omin sanoin, mitä opintojakso tarkoittaa.',null,'Opintojakso on osa opintoja. Sillä on tietty sisältö ja tavoitteet.','Ajattele kurssia osana tutkintoa.','Mainitse, että kyseessä on opintojen rajattu osa.'],
[2,'gap','Valmistaudun ___ (koe).',['kokeeseen'],'kokeeseen','Valmistautua + mihin? Koe taipuu illatiivissa kokeeseen.'],
[3,'sentence','Tee kyllä–ei-kysymys: sinä / puhua / suomea.',['Puhutko suomea','Puhutko sinä suomea'],'Puhutko suomea?','Kysymys alkaa verbillä, johon lisätään -ko tai -kö.'],
[4,'gap','Opettaja tarkisti ___ (uusi opiskelija) tehtävän.',['uuden opiskelijan'],'uuden opiskelijan','Kenen tehtävän? Molemmat sanat ovat genetiivissä.'],
[5,'writing','Kirjoita opettajalle sähköposti, jossa pyydät tehtävälle lisäaikaa. Kerro syy ja ehdota uutta palautuspäivää.',null,'Aihe: Lisäaika tehtävälle\n\nHei!\n\nVoisinko saada lisäaikaa tehtävän palauttamiseen? Olin sairaana viime viikolla. Voisinko palauttaa tehtävän perjantaina?\n\nYstävällisin terveisin\nAmina','Muotoile pyyntö kohteliaasti.','Tarkista, että mukana on pyyntö, syy, ehdotettu päivä ja asiallinen lopetus.'],
];

const examTranslations = [
['What did Amina study in her home country?','Что Амина изучала в своей стране?','Що Аміна вивчала у своїй країні?'],
['Why is Amina looking for blended study options?','Почему Амина ищет смешанный формат обучения?','Чому Аміна шукає змішаний формат навчання?'],
['Who does Amina plan to discuss the options with?','С кем Амина собирается обсудить варианты?','З ким Аміна збирається обговорити варіанти?'],
['In 2022 I ___ (graduate) as a cook.','В 2022 году я ___ (окончить обучение) по специальности повара.','У 2022 році я ___ (закінчити навчання) за фахом кухаря.'],
['Use the perfect tense: I have already ___ (complete) a language course.','Используй perfekti: я уже ___ (пройти) языковой курс.','Ужий perfekti: я вже ___ (пройти) мовний курс.'],
['Use the pluperfect: When I started the course, I had already ___ (study) Finnish for a year.','Используй pluskvamperfekti: когда я начал курс, я уже год ___ (изучать) финский.','Ужий pluskvamperfekti: коли я почав курс, я вже рік ___ (вивчати) фінську.'],
['The course schedule and learning goals are usually found in the course ___.','Расписание и цели обычно можно найти в ___ курса.','Розклад і навчальні цілі зазвичай можна знайти в ___ курсу.'],
['Explain in your own words what opintopiste means.','Объясни своими словами, что означает opintopiste.','Поясни своїми словами, що означає opintopiste.'],
['Explain in your own words what lähiopetus means.','Объясни своими словами, что означает lähiopetus.','Поясни своїми словами, що означає lähiopetus.'],
['If you want to join the course, you have to ___ for it.','Если хочешь попасть на курс, нужно на него ___.','Якщо хочеш потрапити на курс, потрібно на нього ___.'],
['Yesterday I took part in ___ (online lecture).','Вчера я участвовал в ___ (онлайн-лекция).','Учора я брав участь в ___ (онлайн-лекція).'],
['I am interested in ___ (education or training).','Я интересуюсь ___ (обучение).','Я цікавлюся ___ (навчання).'],
['I aim to ___ (develop) my language skills.','Я стремлюсь ___ (развивать) свои языковые навыки.','Я прагну ___ (розвивати) свої мовні навички.'],
['Make a sentence with täytyy: I / submit / assignment / tomorrow.','Составь предложение с täytyy: я / сдать / задание / завтра.','Склади речення з täytyy: я / здати / завдання / завтра.'],
['Make a negative sentence in the present tense: I / not / read / report / today.','Составь отрицательное предложение в настоящем времени: я / не / читать / отчёт / сегодня.','Склади заперечне речення в теперішньому часі: я / не / читати / звіт / сьогодні.'],
['Make a possession sentence: student / have / two / courses.','Составь предложение о принадлежности: студент / иметь / два / курса.','Склади речення на позначення володіння: студент / мати / два / курси.'],
['The course requires two ___ (new textbook).','На курсе нужны два ___ (новый учебник).','На курсі потрібні два ___ (новий підручник).'],
['I looked up the names of the ___ (student, plural) on the list.','Я посмотрел в списке имена ___ (студент, множественное число).','Я переглянув у списку імена ___ (студент, множина).'],
['There are many ___ (new book, plural) in the library.','В библиотеке много ___ (новая книга, множественное число).','У бібліотеці багато ___ (нова книжка, множина).'],
['Write 60–90 words about your education, past work, recent activities and goals.','Напиши 60–90 слов об образовании, прошлой работе, недавних занятиях и целях.','Напиши 60–90 слів про освіту, попередню роботу, недавні справи й цілі.'],
['Email your teacher about your absence next Tuesday. Ask about assignments and say when you will return.','Напиши преподавателю об отсутствии в следующий вторник. Спроси о заданиях и укажи дату возвращения.','Напиши викладачеві про відсутність наступного вівторка. Запитай про завдання та вкажи дату повернення.'],
['Last year I ___ (work) at a restaurant.','В прошлом году я ___ (работать) в ресторане.','Минулого року я ___ (працювати) в ресторані.'],
['Use the perfect tense: I have ___ (learn) a lot in this course.','Используй perfekti: я многое ___ (узнать) на этом курсе.','Ужий perfekti: я багато ___ (дізнатися) на цьому курсі.'],
['Explain in your own words what opintojakso means.','Объясни своими словами, что означает opintojakso.','Поясни своїми словами, що означає opintojakso.'],
['I am preparing for ___ (exam).','Я готовлюсь к ___ (экзамен).','Я готуюся до ___ (іспит).'],
['Make a yes-or-no question: you / speak / Finnish.','Составь вопрос с ответом «да» или «нет»: ты / говорить / по-фински.','Склади запитання з відповіддю «так» або «ні»: ти / говорити / фінською.'],
['The teacher checked the assignment of the ___ (new student).','Преподаватель проверил задание ___ (новый студент).','Викладач перевірив завдання ___ (новий студент).'],
['Email your teacher to ask for an extension. Explain why and suggest a new deadline.','Напиши преподавателю с просьбой продлить срок. Объясни причину и предложи новую дату сдачи.','Напиши викладачеві з проханням продовжити термін. Поясни причину та запропонуй нову дату здачі.'],
];

// Named records retain stable ids and references to the canonical dictionary.
const examLexemeLinks=[['opiskella'],['monimuoto-opiskelu'],['opinto-ohjaaja'],['valmistua'],['suorittaa'],['opiskella'],['kurssi'],['opintopiste'],['lähiopetus'],['ilmoittautua'],['osallistua'],['olla kiinnostunut'],['pyrkiä'],['suorittaa tehtäviä'],['lukea'],['opiskelija','kurssi'],['uusi'],['opiskelija'],['uusi'],['osaaminen','tavoite'],['opettaja'],['työskennellä'],['oppia'],['opintojakso'],['valmistautua'],['puhua'],['uusi','opiskelija'],['opettaja']];
const examTagLinks=[['Tekstin ymmärtäminen'],['Tekstin ymmärtäminen'],['Tekstin ymmärtäminen'],['Imperfekti'],['Perfekti'],['Pluskvamperfekti'],['Opiskelusanat'],['Selitystehtävä'],['Selitystehtävä'],['Verbirektio'],['Verbirektio'],['Verbirektio'],['Verbirektio'],['Lausetyypit','Totaaliobjekti'],['Lausetyypit','Partitiiviobjekti'],['Lausetyypit'],['Kongruenssi','Partitiivi yksikkö'],['Genetiivi','Yksikkö ja monikko'],['Partitiivi monikko','Kongruenssi'],['Itsestä kertominen','Aikamuodot'],['Sähköposti'],['Imperfekti'],['Perfekti'],['Selitystehtävä'],['Verbirektio'],['Lausetyypit'],['Genetiivi','Kongruenssi'],['Sähköposti']];
const examRecords=[...legacyExamItems,...legacyTrainingItems].map((r,i)=>({id:'exam-original-'+(i+1),version:1,topic:r[0],format:r[1],prompt:r[2],options:r[3],model:r[4],hint:r[5],explanation:r[6]||r[5],lexemeIds:examLexemeLinks[i],tags:examTagLinks[i],translations:examTranslations[i]}));
const examItems=examRecords.slice(0,21), trainingItems=examRecords.slice(21);
const examTranslationByItem=new Map(examRecords.map(q=>[q,q.translations]));
