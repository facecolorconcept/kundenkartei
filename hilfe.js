// Modul „Hilfe“: Schritt-für-Schritt-Anleitungen zu allen Bereichen. Aus jeder Karte mit „?“ direkt erreichbar.
(function () {
  const FCC = window.FCC = window.FCC || {};
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Jedes Thema: kurzer Satz + nummerierte Schritte + optionale Tipps. Text darf <b> enthalten.
  const THEMEN = [
    { id: 'start', t: 'Erste Schritte', k: 'App aufs iPhone, anmelden, Knöpfe oben', s: [
      'Öffne die Kartei in <b>Safari</b> auf dem iPhone.',
      'Tippe unten auf <b>Teilen</b> und dann auf <b>Zum Home-Bildschirm</b>. Ab jetzt startest du die Kartei wie eine App.',
      'Tippe auf <b>Mit Google anmelden</b> und wähle info@facecolorconcept.de. Setze beim ersten Mal <b>alle Häkchen</b> (Drive, Kalender, Kontakte, Aufgaben).',
      'Oben rechts siehst du einen <b>grünen Punkt „Drive“</b>: Die Kartei ist verbunden und speichert in deinen Google-Drive-Ordner.',
      'Der <b>Halbkreis</b> daneben schaltet die Ansicht: automatisch (tagsüber hell, abends dunkel), immer hell, immer dunkel.',
      'Der <b>Pfeil im Kreis</b> lädt alles neu, zum Beispiel wenn du am Laptop etwas eingetragen hast.',
      'Die <b>Bereiche</b> wie Übersicht, Kalender und Kundenkartei findest du am iPhone und am iPad hochkant unten, am Notebook und am iPad quer in der Leiste links.',
      'Die <b>Tür mit Pfeil</b> meldet dich ab. Mach das immer an fremden Geräten.'
    ], tipp: 'Google fragt etwa einmal pro Stunde kurz nach. Ein Tipp auf „Mit Google anmelden“ genügt, du arbeitest danach an derselben Stelle weiter.' },
    { id: 'termin', t: 'Ein Termin von Anfang bis Ende', k: 'Der ganze Ablauf auf einen Blick', s: [
      '<b>Vor dem Termin</b>: Neue Kundin? Tippe in der Kartei auf <b>+ Kundin</b>, Vor- und Nachname reichen. Den Rest trägt sie gleich selbst ein.',
      '<b>Kundin kommt</b>: Akte öffnen, ganz oben unter <b>Termin heute</b> die Behandlung antippen. Steht der Termin heute im Kalender, ist sie meist schon ausgewählt. Bei <b>1 Formulare</b> steht orange, was fehlt. Tippe auf <b>Ausfüllen lassen</b> und gib ihr das iPad.',
      '<b>Sie unterschreibt</b> mit dem Stift. Braucht es auch deine Unterschrift, gibt sie dir das iPad zurück. Zum Schluss den Knopf <b>gedrückt halten</b>.',
      '<b>Schau kurz in die Akte</b>: Hat sie etwas angekreuzt, steht es orange unter „Angekreuzt“. Entscheide dann, ob du behandelst.',
      '<b>Behandlung</b>: Bei <b>2 Behandlung dokumentieren</b> auf <b>Bogen öffnen</b> tippen und ausfüllen. Vorher-Foto direkt im Bogen machen.',
      '<b>Nur beim PMU</b>: Nach dem Vorzeichnen in der Akte auf <b>Freigabe der Vorzeichnung unterschreiben lassen</b>, nach der Behandlung auf <b>Abnahme unterschreiben lassen</b>.',
      '<b>Folgetermin mit gültigem Bogen</b>: Statt des ganzen Gesundheitsbogens fragt die Kartei nur „Hat sich seitdem etwas geändert?“. Tippe auf <b>Kurzcheck ausfüllen lassen</b>. Sagt die Kundin Ja, lässt du den ausführlichen Bogen neu ausfüllen.',
      '<b>E-Mail-Service</b> (freiwillig): Ein Tipp auf <b>Fragen</b>, die Kundin trägt ihre E-Mail ein und sagt, ob du sie an Nachbehandlungen erinnern darfst.',
      '<b>Nach der Behandlung</b>: Nachher-Foto, Ergebnis und „Kundin zufrieden“ eintragen, <b>Bogen speichern</b>. In der Akte steht dann <b>Nach der Behandlung</b>: Rechnung, Pflegehinweise und Folgetermin untereinander, jeder Schritt mit einem Knopf.',
      '<b>Erledigtes</b> bekommt dort einen Haken. Passt ein Schritt nicht, tippst du auf <b>Nicht nötig</b>. Ist alles erledigt, verschwindet die Karte, sonst nach sieben Tagen.'
    ], tipp: 'Mehr musst du dir nicht merken. Alles Weitere, zum Beispiel PDFs und Nachweise, legt die Kartei selbst in Drive ab.' },
    { id: 'uebersicht', t: 'Die Übersicht', k: 'Was heute wichtig ist', s: [
      'Die Übersicht ist deine Startseite. <b>Alles darauf lässt sich antippen.</b>',
      '<b>Schnellstart</b> ganz oben: <b>Neue Kundin</b>, <b>Behandlung dokumentieren</b> (Kundin wählen, die Akte öffnet sich bei „Termin heute“) und <b>Vorher-Foto</b> (Kundin wählen, Kamera geht auf, das Foto landet in ihrer Akte) und <b>Dokument ablegen</b> (Papier fotografieren, die Kartei schlägt Kundin, Art und Datum vor).',
      '<b>Nachbehandlungen in 30 Tagen</b>: Kundinnen, bei denen eine PMU-Nachbehandlung oder ein Lifting bald fällig oder schon fällig ist.',
      '<b>Zahlen</b> ganz unten aufklappen: Kundinnen, Behandlungen, Zufriedenheit und zuletzt behandelt. Ein Tipp auf die Zahl zeigt genau diese Kundinnen in der Kartei.',
      '<b>Aufgaben</b>: alles, was du dir vorgenommen hast, sortiert nach überfällig, heute, morgen und später.',
      '<b>Jetzt dran</b>: Dinge, die die Kartei selbst erkennt, zum Beispiel fällige Nachbehandlungen. Hat die Kundin Erinnerungen per E-Mail erlaubt, steht daneben <b>Mail</b>. Oben fasst <b>Erinnerungen per Mail</b> alle zusammen: Text prüfen, Häkchen setzen, senden.',
      '<b>Sicherung</b>: Ist die letzte Sicherung älter als 30 Tage, erinnert dich die Kartei hier daran.',
      '<b>Zufriedenheit</b>: Antippen der Farbe zeigt die Kundinnen dazu.',
      '<b>Zuletzt behandelt</b> und <b>Balken</b>: Antippen öffnet die Kundinnen des Monats.'
    ] },
    { id: 'kalender', t: 'Kalender und Online-Buchung', k: 'Termine aus Google, Kundin zuordnen', s: [
      'Tippe auf <b>Kalender</b> (am iPhone unten, am Notebook in der Leiste links). Du siehst die Woche mit allen Terminen aus deinem Google Kalender, auch die Online-Buchungen.',
      'Termine sind volle Blöcke: <b>rosé</b> mit Akte (mit Namen der Kundin), <b>dunkelbraun</b> ohne Akte. Leere Flächen sind frei. Über jedem Tag steht, wie viele Termine es sind oder „frei“. Ein Tipp auf den Termin, dann <b>Akte öffnen</b>.',
      'Neue Buchung ohne Akte: Termin antippen, dann <b>Als Kundin anlegen</b>. Name, E-Mail und, falls angegeben, die Telefonnummer aus der Buchung sind schon eingetragen.',
      'Mit <b>‹</b> und <b>›</b> blätterst du wochenweise, <b>Heute</b> springt zurück.',
      'Termine anlegen, verschieben oder absagen machst du weiter im <b>Google Kalender</b>. Der Knopf oben rechts öffnet ihn.',
      'Auf der <b>Übersicht</b> steht ganz oben „Heute im Studio“ mit allen Terminen des Tages.',
      '<b>Anzahlung</b>: Termin antippen, unten den Betrag eintragen und <b>Speichern</b>. Ist das Geld da, tippst du auf <b>noch nicht erhalten</b>, dann steht dort „erhalten“. Im Kalender zeigt ein kleines <b>€</b> offene Anzahlungen, <b>€ ✓</b> erhaltene.'
    ], tipp: 'Die Kartei erkennt eine Kundin an ihrer E-Mail-Adresse aus der Buchung. Steht bei der Kundin keine oder eine andere E-Mail, sucht sie nach dem vollen Namen im Termintitel.' },
    { id: 'jetzt', t: 'Jetzt dran', k: 'Farben, Erledigt, Merken', s: [
      'Der farbige Streifen links zeigt, wie dringend etwas ist: <b>rot</b> = unzufriedene Kundin, bitte zuerst; <b>orange</b> = prüfen, zum Beispiel Fragebogen fehlt; <b>rosé</b> = fällig, zum Beispiel Nachbehandlung; <b>grün</b> = Hinweis, zum Beispiel neuer Kontakt.',
      'Tippe auf den <b>Namen</b>, um die Akte zu öffnen.',
      '<b>Erledigt</b> (bei Rückmeldungen): Du hast nachgefasst, der Punkt verschwindet.',
      '<b>Merken</b>: macht aus dem Punkt eine Aufgabe mit Datum und Erinnerung. Solange die Aufgabe offen ist, steht der Punkt nicht doppelt hier.',
      'Fällige Nachbehandlungen verschwinden von selbst, sobald du die Behandlung im Bogen einträgst.'
    ] },
    { id: 'akte', t: 'So ist die Akte aufgebaut', k: 'Fünf Reiter statt einer langen Seite', s: [
      'Oben stehen Name, <b>Anrufen</b>, <b>WhatsApp</b> und <b>Mail</b>, darunter Allergien, Blutverdünner und Fragebogen. Orange heißt: bitte ansehen.',
      '<b>Heute</b>: alles für den Termin. Formulare, Bogen, danach Rechnung, Pflegehinweise und Folgetermin.',
      '<b>Verlauf</b>: frühere Behandlungen und deine Notizen. Zeile antippen öffnet den Bogen.',
      '<b>Fotos</b>: Vorher, Nachher und die Beratung für Brauen und Lippen.',
      '<b>Ablage</b>: Rechnungen und Dokumente.',
      '<b>Extras</b>: Treuekarte, Gutschein, Google-Bewertung, Datenauskunft und Archiv.'
    ], tipp: 'Am iPhone stehen unten die Bereiche für jeden Tag. Marketing, Belege, Bericht, Hilfe und Administration findest du unter <b>Mehr</b>.' },
    { id: 'kundin', t: 'Kundin anlegen und finden', k: 'Neue Kundin, Suche, Tabelle', s: [
      'Tippe auf <b>+ Neue Kundin</b>. Pflicht sind nur Vor- und Nachname.',
      'Beim Speichern trägt die Kartei die Kundin auch in <b>Google Kontakte</b> ein (Label „Facecolorconcept“). Gesundheitsdaten landen dort nie.',
      'Kontakte, die du in Google Kontakte mit dem Label „Facecolorconcept“ anlegst, erscheinen in der Liste als <b>Kontakt</b>. Öffnen und speichern macht daraus eine Akte.',
      '<b>Suche oben</b>: Name, Telefon, Pigment, Charge oder Notiz eintippen. Am Laptop springt die Taste „/“ in die Suche.',
      'In der Kartei schaltest du oben zwischen <b>Karten</b>, <b>Tabelle</b> und <b>Behandlungen</b>. In der Tabelle sortierst du per Tipp auf die Überschrift und filterst über die Felder darüber, auch unter <b>Mehr Filter</b> nach Einwilligung, „Gefunden über“ und Archiv. Bei den Karten wählst du die Reihenfolge unter dem Suchfeld.',
      '<b>Mehrere auf einmal ändern</b>: In der Tabelle links ankreuzen, dann unten <b>Ändern</b>. Du kannst „Gefunden über“ ergänzen, eine Notiz anhängen, die Bitte um eine Bewertung eintragen, archivieren oder eine Aktion starten. Einwilligungen und Gesundheitsangaben änderst du nur einzeln.',
      '<b>CSV exportieren</b> in der Tabelle: lädt eine Liste für Excel oder Numbers herunter, ohne Gesundheitsdaten.',
      'Bei <b>Instagram</b> reicht der Name, zum Beispiel @laura.beauty. In der Akte wird er zum Link auf ihr Profil, und die Suche findet sie auch darüber.'
    ] },
    { id: 'behandlung', t: 'Behandlung dokumentieren', k: 'Bogen ausfüllen, Folgetermin', s: [
      'Öffne die Akte, tippe oben unter <b>Termin heute</b> auf die Behandlung, zum Beispiel <b>Lash Lift</b>, und dann auf <b>Lash Lift-Bogen öffnen</b>.',
      'War die Kundin schon einmal da, siehst du oben <b>„Nächstes Mal anders“</b> vom letzten Termin. <b>Werte übernehmen</b> füllt alles vom letzten Mal vor, das Ergebnis bleibt leer.',
      '<b>Gestrichelte Kreise</b> zeigen, was du beim letzten Mal gewählt hattest.',
      'Fülle die Abschnitte von oben nach unten aus. Antippen wählt aus, noch einmal antippen nimmt es zurück.',
      'Bei jeder Auswahl kannst du <b>mehrere Felder</b> antippen, zum Beispiel zwei Techniken oder Zupfen und Waxing. Nur bei Ja/Nein-Fragen und bei „Kundin zufrieden“ gilt eine Antwort. Tippst du „keine“ an, gehen die anderen Felder aus.',
      'Trag unter <b>Kundin zufrieden</b> ja, teils oder nein ein. Das erscheint in der Übersicht.',
      'Trag oben den <b>Preis in €</b> ein. Daraus rechnet der Bereich Umsatz. Bei einem Model ohne Bezahlung tippst du darunter auf <b>TFP</b>.',
      'Beim <b>PMU</b> siehst du über den Feldern dein <b>Material</b> aus der Administration. Ein Tipp auf ein Pigment trägt Name, Charge und Haltbarkeit ein, der zweite Tipp füllt Pigment 2. Genauso bei Gerät und Nadel. Abgelaufene Pigmente stehen orange ganz hinten.',
      'Fotos machst du direkt im Bogen unter <b>Fotos</b>: „+ Foto“ bei Vorher oder Nachher.',
      'Tippe auf <b>Bogen speichern</b>. In der Akte steht dann <b>Nach der Behandlung</b> mit Rechnung, Pflegehinweisen und Folgetermin.',
      'Pflegehinweise später schicken: in der Akte bei <b>Beim letzten Mal</b> auf <b>Pflegehinweise senden</b>. Wurden sie schon geschickt, steht dort ein Haken.'
    ] },
    { id: 'tfp', t: 'TFP und Datum ändern', k: 'Kostenlos gegen Fotos, Termine nachtragen', s: [
      '<b>TFP</b> heißt „Time for Print“: Das Model bekommt die Behandlung kostenlos, du bekommst die Fotos. Tippe im Bogen oben bei <b>Abrechnung</b> auf <b>TFP (kostenlos gegen Fotos)</b>.',
      'Eine TFP-Behandlung braucht keine Rechnung und zählt nicht im Umsatz. Im Nachweis für die Förderung steht sie als eigene Liste. Den <b>üblichen Preis</b> kannst du zur Info eintragen.',
      'Der <b>TFP-Vertrag</b> steht in der Akte unter <b>Termin heute</b> als Link „Model-Termin?“. Ist er für heute unterschrieben, ist TFP im neuen Bogen schon ausgewählt. Beim PMU trägst du in der Einverständniserklärung als Vergütung 0 ein.',
      '<b>Alten Termin nachtragen</b>: In der Akte den Bogen öffnen, oben das richtige <b>Datum</b> wählen, ausfüllen, speichern. Den Papierbogen lädst du unter <b>Dokumente</b> hoch und hebst das Original auf.',
      '<b>Ein Datum ändern</b>: Kundenkartei, oben <b>Behandlungen</b>, auf das Datum tippen. Oder in der Akte den Bogen mit <b>Ansehen</b> öffnen.',
      '<b>Mehrere auf einmal</b>: Behandlungen links ankreuzen, dann unten <b>Ändern</b>. Du siehst bei jeder, was vorher dort stand und was neu ist. Erst <b>Speichern</b> ändert etwas.'
    ], faq: [
      ['Warum ist ein Datum gesperrt?', 'Es gibt schon eine Rechnung dazu. Auf der Rechnung steht das Datum der Behandlung, beides muss zusammenpassen. Ist das Datum wirklich falsch, storniere die Rechnung, ändere das Datum und schreib eine neue. Gibt es nur einen Entwurf, lösche ihn zuerst.'],
      ['Sieht man, dass ich etwas geändert habe?', 'Ja. Im Bogen steht, wann du was von welchem auf welchen Wert geändert hast. Das gehört zur Dokumentation und steht auch in der Datenauskunft.'],
      ['Ändern sich unterschriebene Formulare mit?', 'Nein. Sie behalten Datum und Unterschrift. Lass auch nie nachträglich mit einem alten Datum unterschreiben.'],
      ['Das Model zahlt einen Special-Preis. Ist das TFP?', 'Nein. Sobald Geld fließt, lässt du „Kundin bezahlt“ stehen und schreibst eine Rechnung.']
    ], tipp: 'Ob du TFP-Behandlungen in der Steuer mit einem Wert ansetzen musst, klärst du einmal mit einer Steuerberatung. Die Kartei setzt keinen an.' },
    { id: 'formulare', t: 'Formulare und Unterschrift', k: 'Kundin füllt am iPad aus, PDF als Nachweis', s: [
      'Öffne die Akte. Ganz oben unter <b>Termin heute</b> tippst du auf die Behandlung, zum Beispiel <b>Lash Lift</b>. Bei Schritt <b>1 Formulare</b> siehst du, was nötig ist und was schon unterschrieben ist. Der TFP-Vertrag für Model-Termine steht als Link darunter.',
      'Tippe auf <b>Ausfüllen lassen</b>. Name, Telefon und E-Mail aus der Akte sind schon eingetragen.',
      'Bei manchen Formularen kommt zuerst die <b>Vorbereitung für dich</b>, zum Beispiel Preis und Bereich beim PMU. Danach tippst du auf <b>iPad an die Kundin geben</b>.',
      'Die Kundin geht Seite für Seite durch und <b>unterschreibt mit dem Stift</b>. Fehlt eine Antwort, markiert die Kartei sie rot.',
      'Braucht das Formular auch deine Unterschrift, bittet die Kartei die Kundin, dir das iPad zu geben. Dann unterschreibst du.',
      'Zum Schluss steht da „Danke“. Halte den Knopf unten <b>gedrückt</b>, um zur Akte zurückzukehren. So kann die Kundin nicht versehentlich in deiner Kartei landen.',
      'Beim <b>PMU</b> gibt es drei Unterschriften zu verschiedenen Zeitpunkten: <b>Einverständnis</b> vorher, <b>Freigabe der Vorzeichnung</b> vor dem Pigmentieren und <b>Abnahme</b> danach. Die Karte zeigt dir jeweils den nächsten Schritt.',
      'Alle unterschriebenen Formulare stehen in der Akte unter <b>Ablage</b>. <b>Ansehen</b> zeigt Antworten und Unterschriften, <b>PDF</b> lädt den Nachweis mit deinem Logo herunter. Eine Kopie liegt automatisch in Drive im Ordner der Kundin.',
      'Wünscht die Kundin das Formular per E-Mail: bei Dokumente neben dem Formular auf <b>Mail</b> tippen. Adresse und Text sind vorbereitet, das PDF hängt an. Haken setzen, dass die Kundin es wünscht, dann <b>Senden</b>. Die Mail geht von info@facecolorconcept.de raus und liegt danach in Gmail unter „Gesendet“. In der Akte steht „per Mail gesendet am …“.',
      'Beim <b>allerersten Versand</b> fragt Google einmal, ob die Kartei E-Mails in deinem Namen senden darf. Häkchen setzen und bestätigen. Das passiert nur einmal.',
      'Im <b>Behandlungsbogen</b> steht oben, ob alles unterschrieben ist. Was die Kundin heute unterschrieben hat, ist in der Checkliste schon abgehakt.'
    ], tipp: 'Nach der Unterschrift ist das Formular gesperrt und bekommt eine Prüfsumme. Ändern geht nicht, nur neu ausfüllen lassen. Angaben wie Geburtsdatum, Anschrift, Allergien und Blutverdünner übernimmt die Kartei in die Akte. Was die Kundin angekreuzt hat, siehst du in der Akte orange unter „Angekreuzt“.' },
    { id: 'fotos', t: 'Fotos, Notizen, Dokumente', k: 'Alles rund um die Akte', s: [
      '<b>Vorher / Nachher</b> in der Akte: „+ Vorher-Foto“ oder „+ Nachher-Foto“. Du kannst fotografieren oder aus deinen Bildern wählen. Antippen vergrößert.',
      '<b>Notizen</b>: Text eintippen, „Notiz speichern“. Mit Datum, neueste oben.',
      'Am Notebook und am iPad klappt die Kundenliste beim Öffnen einer Akte zu einer schmalen Leiste mit Kürzeln ein. Ein Tipp auf ein Kürzel öffnet die nächste Kundin, <b>»</b> zeigt wieder die ganze Liste.',
      '<b>Fotos zoomen</b>: Foto antippen, dann mit zwei Fingern auseinanderziehen, doppelt tippen oder <b>+</b> und <b>−</b> nutzen. Vergrößert schiebst du das Foto mit einem Finger.',
      '<b>Dokumente</b>: die PDFs der digital unterschriebenen Formulare landen hier von selbst. Alte Papiere legst du mit „+ Dokument“ ab. Mehr dazu unter „Dokumente ablegen“.',
      'Ein Foto passt nicht? Antippen, dann <b>Ausblenden</b> (bleibt gespeichert, „Ausgeblendete Fotos zeigen“ holt es zurück) oder <b>Löschen</b> (zweimal tippen; das Foto liegt danach noch 30 Tage im Papierkorb von Google Drive).',
      'Die Fotos werden vor dem Hochladen verkleinert, damit es auch unterwegs schnell geht.',
      '<b>Nachher-Foto bearbeiten</b>: Foto antippen, dann <b>Bearbeiten</b>. Wie das geht, steht unter „Nachher-Fotos bearbeiten“.'
    ] },
    { id: 'dokumente', t: 'Dokumente ablegen', k: 'Papier fotografieren, Text wird gelesen', s: [
      'In der Akte auf <b>+ Dokument</b> tippen oder auf der Übersicht auf <b>Dokument ablegen</b>. Fotografiere das Papier oder wähle ein PDF. Mehrere Fotos auf einmal werden ein PDF.',
      'Die Kartei liest den Text und schlägt <b>Kundin, Art, Datum und Name</b> vor. Schau kurz drüber. Handschrift erkennt sie nicht immer richtig. Was du selbst einträgst, überschreibt sie nicht.',
      '<b>Drehen</b> und <b>Zuschneiden</b> gehen direkt am Bild. Schneidest du etwas weg, bleibt das ganze Papier zusätzlich in Drive.',
      '<b>Gleich mit erledigen</b>: Bei einem Fragebogen trägt die Kartei das Datum in die Akte ein, bei einem TFP-Vertrag kennzeichnet sie die Behandlung von diesem Tag. Beides kannst du abwählen. Telefon oder Anschrift übernimmt sie nur, wenn du sie antippst.',
      'Gibt es für den Tag noch keinen Behandlungsbogen, wählst du die Behandlung aus. Nach dem Ablegen öffnet sich der Bogen mit dem richtigen Datum.',
      '<b>Ändern</b> neben einem Dokument: Name, Datum und Art, drehen, zuschneiden, in eine andere Akte legen oder löschen. Gelöschtes liegt noch 30 Tage im Papierkorb von Google Drive.',
      'Digital unterschriebene Formulare lassen sich nicht ändern. Sie sind dein Nachweis.'
    ], tipp: 'Gesundheitsangaben liest die Kartei nie aus einem Papier in die Akte. Die trägst du selbst ein. Erkennt sie eine Rechnung fürs Studio, schickt sie dich zu den Belegen.' },
    { id: 'retusche', t: 'Nachher-Fotos bearbeiten', k: 'Retusche für Vorher/Nachher-Bilder', s: [
      'Tippe in der Akte oder im Behandlungsbogen auf ein <b>Nachher-Foto</b> und dann auf <b>Bearbeiten</b>.',
      'Unten wählst du den Reiter: <b>Retuschieren</b>, <b>Make-up</b>, <b>Überlagern</b> oder <b>Kulisse</b>. Darüber stehen die Werkzeuge, bei Retuschieren nach Haut, Farbe, Augen &amp; Zähne und Makel sortiert. Deine Werte aus dem Spickzettel sind schon eingestellt.',
      '<b>Pinsel</b>: mit dem Finger über die Stelle fahren. Zu viel erwischt? Auf <b>Radierer</b> umschalten. <b>Fläche</b> zeigt rot, was du schon abgefahren hast.',
      '<b>Stärke</b> und <b>Pinsel</b> stellst du mit den Reglern ein. <b>Dein Wert</b> holt den Wert aus dem Spickzettel zurück. Ein Tipp auf den Werkzeugnamen erklärt das Werkzeug.',
      '<b>Verheilen</b>: Kreisgröße einstellen und auf Pickel, Narbe oder Fleck tippen. <b>Überlagern</b>: erst eine schöne Hautstelle antippen, dann über die unruhige Stelle malen.',
      '<b>Make-up</b>: Mit der <b>Pipette</b> tippst du auf Stirn, Haar oder Auge und übernimmst genau diesen Ton für Kontur, Aufhellen oder Hautton. <b>Schwarz</b> betont den Wimpernkranz.',
      '<b>Kulisse</b>: <b>Alles füllen</b> tippen, dann mit dem Radierer über die Kundin fahren. Der Hintergrund wird weich, die Kundin bleibt scharf.',
      'Das <b>Häkchen</b> übernimmt, das <b>X</b> verwirft. Beim Wechsel des Werkzeugs wird automatisch übernommen. Oben gehen <b>Zurück</b> und <b>Vor</b>, <b>Vorher</b> gedrückt halten zeigt das Original.',
      '<b>Zoomen</b>: mit zwei Fingern auseinanderziehen oder rechts am Bild <b>+</b> und <b>−</b> tippen. Das Viereck zeigt wieder das ganze Bild. Am iPad mit Trackpad und am Notebook geht es auch mit Zusammenziehen auf dem Trackpad oder dem Mausrad.',
      'Der Pinsel bleibt auf dem Bildschirm gleich groß. Zoomst du hinein, malst du im Bild also feiner. So arbeitest du am Wimpernkranz und an den Augen genau.',
      '<b>Hand</b> rechts am Bild: Ein Finger verschiebt das Bild, ohne zu malen. Nochmal tippen, dann malst du wieder. Zwei Finger verschieben immer.',
      '<b>Vergleich</b> (unterster Knopf rechts): links Vorher, rechts Nachher. Mit dem Finger schiebst du die Linie hin und her.',
      'Mehr Platz fürs Foto: Tipp auf den <b>Griff</b> oben am Bedienfeld. Die Werkzeuge klappen ein, Reiter und Häkchen bleiben.',
      '<b>In Akte speichern</b> legt das Ergebnis als zusätzliches Nachher-Foto ab, gekennzeichnet mit „bearbeitet“. Das Original bleibt immer erhalten. Im Bogen wird es mit „Bogen speichern“ gesichert.'
    ], tipp: 'Pigmentierte Stellen wie Brauen, Lidstrich und Lippen immer auslassen. Deine Arbeit soll echt bleiben, sonst sieht die Kundin in echt etwas anderes als auf Instagram. Das Foto wird nur im Browser bearbeitet und erst beim Speichern in deinen Drive-Ordner geladen.' },
    { id: 'simulation', t: 'Beratung: Brauen und Lippen', k: 'Simulation am Vorher-Foto in sechs Schritten', s: [
      'Öffne die Akte und tippe bei <b>Vorher / Nachher</b> auf <b>Brauen beraten</b> oder <b>Lippen beraten</b>. Oben siehst du sechs Schritte. Mit <b>Weiter</b> und <b>Zurück</b> gehst du durch, ein Tipp auf einen Schritt springt direkt dorthin.',
      '<b>1 Foto</b>: Das neueste Vorher-Foto ist schon geladen. Sonst <b>+ Anderes Foto</b>: von vorne, Kopf gerade, neutraler Ausdruck, gleichmäßiges Licht. Bei Lippen am besten locker geschlossen.',
      '<b>2 Punkte</b>: Tippe auf <b>Automatisch erkennen</b>. Die Kartei setzt die Punkte auf Brauen oder Lippen und auf die Pupillen. Prüf jeden Punkt und korrigiere nach Anatomie. Beim ersten Mal lädt die Erkennung etwa 18 MB, danach geht es schnell.',
      'Brauen: <b>A</b> Anfang unten, <b>A1</b> Anfang oben, <b>B</b> Bogen oben, <b>B1</b> Bogen unten, <b>C</b> Ende. Lippen: Punkte genau auf die natürliche Lippenlinie und die Mundspalte. Die blauen <b>Pupillen-Punkte</b> gehören in die Mitte der Pupillen.',
      'Ein Punkt bewegt sich erst, wenn du den Finger ein kleines Stück schiebst, und dann nur halb so weit. Für ganz feine Korrekturen: Punkt antippen, dann die <b>Pfeile</b>. <b>Beide Seiten gleich</b> spiegelt an der Mittellinie, <b>Raster</b> zeigt 5-mm-Kästchen, <b>Punkte fixieren</b> sperrt alles.',
      'Unter den Punkten stehen die <b>Messwerte in Millimetern</b>: bei Brauen zum Beispiel Abstand der Anfänge, Länge, Bogenhöhe und Höhenunterschied, bei Lippen Breite, Höhe von Ober- und Unterlippe und Symmetrie. Maßstab ist ein mittlerer Pupillenabstand von 62 mm, also Richtwerte.',
      '<b>3 Technik</b>: Technik und Farbton antippen. Die Farben sind Annäherungen, keine Herstellerpigmente.',
      '<b>4 Anpassen</b>: Deckkraft, Bogen und Weichheit. Bei Brauen gibt es den <b>Feinschliff in Millimetern</b> für Dicke, Bogen, Ende und Länge. Über 2 mm warnt die Kartei, passend zu deinem Grundsatz. Bei Lippen gibt es <b>Kontur nach innen</b>, nie nach außen.',
      '<b>5 Vergleich</b>: Alle Techniken nebeneinander auf demselben Foto. Antippen wählt. Mit <b>Aktuellen Stil merken</b> sammelst du Varianten und vergleichst sie.',
      '<b>6 Speichern</b>: Notiz eintragen und <b>In Akte speichern</b>. Das Bild kommt als Foto „Simulation“ in die Akte, auf Wunsch zusätzlich mit Punkten. Technik, Farbe, Messwerte und Notiz stehen als Notiz in der Akte.',
      '<b>Ansicht für Kundin</b> zeigt nur das Foto groß. <b>Vorher</b> gedrückt halten zeigt das Foto ohne Simulation. <b>Nah</b> zoomt auf Brauen oder Lippen, <b>Gesicht</b> zeigt alles.'
    ], tipp: 'Die Simulation ist eine Hilfe für das Gespräch, keine Vorzeichnung. Foto und Erkennung bleiben auf dem Gerät, erst beim Speichern kommt das Bild in deinen Drive-Ordner.' },
    { id: 'einwilligung', t: 'Einwilligungen und E-Mail-Service', k: 'Was die Kundin erlaubt hat, auf einen Blick', s: [
      'In jeder Akte klappst du oben <b>Kontaktdaten und Einwilligungen</b> auf. Dort steht: Daten, Behandlung, Fotos Akte, Veröffentlichung und Mail-Erinnerung. <b>Grün</b> = erteilt, <b>rot</b> = abgelehnt oder widerrufen, <b>orange</b> = noch keine Angabe.',
      'Die Kartei liest das aus den unterschriebenen Formularen. Ein Tipp auf eine Einwilligung zeigt, aus welchem Formular sie stammt und von wann.',
      '<b>Widerruf</b>: Zieht eine Kundin ihr Okay für Veröffentlichung oder Erinnerungen zurück, tippst du auf die Einwilligung und dann auf <b>Widerruf eintragen</b>. Ab dann gilt nein.',
      '<b>E-Mail-Service</b>: Bei „Mail-Erinnerung“ ohne Angabe gibt es den Knopf <b>Einwilligung einholen</b>. Die Kundin füllt das kurze Formular am iPad aus und unterschreibt.',
      'In der Kundenliste hilft die Auswahl unter dem Suchfeld: <b>Einwilligung offen</b>, <b>Darf gepostet werden</b> und <b>Mail-Erinnerung erlaubt</b>. Vor jedem Instagram-Post ein Blick auf „Darf gepostet werden“.',
      '<b>Pflegehinweise</b> gehören zur Behandlung und gehen an jede Kundin mit E-Mail-Adresse. <b>Erinnerungen</b> gehen nur an Kundinnen mit Einwilligung. Unter jeder Erinnerung steht, wie sie sich abmelden.'
    ], tipp: 'Antwortet eine Kundin mit „Abmelden“: Akte öffnen, auf Mail-Erinnerung tippen, Widerruf eintragen.' },
    { id: 'aufgaben', t: 'Aufgaben und Erinnerungen', k: 'Nichts mehr vergessen', s: [
      'Tippe auf <b>+ Aufgabe</b>, in der Übersicht oder in einer Akte.',
      'Schreib, was zu tun ist, und wähle das <b>Fälligkeitsdatum</b>. Die <b>Kundin</b> ist freiwillig. Wählst du eine, steht die Aufgabe auch in ihrer Akte.',
      'Wähle die <b>Erinnerung</b>: keine, 1 Tag vorher um 9 Uhr, am Tag um 8 Uhr oder selbst wählen. Unten steht genau, wann die Mitteilung kommt.',
      'In der Akte unter Aufgaben gibt es <b>Folgetermin merken</b>: aufklappen, ein Tipp, zum Beispiel „PMU-Nachbehandlung · in 6 Wochen“, und die Aufgabe ist vorausgefüllt.',
      'Erledigt? Tippe auf den <b>Kreis</b> vor der Aufgabe. Die Erinnerung verschwindet dann auch aus dem Kalender.',
      'Ändern oder löschen: Aufgabe antippen.',
      'Ab sechs Aufgaben gibt es in der Übersicht Suche und Filter. <b>Mehrere auswählen</b> verschiebt mehrere Aufgaben auf einen anderen Tag oder hakt sie zusammen ab.'
    ], tipp: 'Deine Aufgaben stehen auch in <b>Gmail</b> (rechte Seitenleiste) und in der App <b>Google Tasks</b>. Die Mitteilung aufs iPhone kommt über den <b>Google Kalender</b>: Installiere dafür die Google-Kalender-App oder richte dein Studio-Konto im iPhone-Kalender ein.' },
    { id: 'marketing', t: 'Marketing', k: 'Aktionen, Gutscheine, Treuekarte, Teleprompter, Bewertungen, Wiederkommen', s: [
      'Tippe auf <b>Marketing</b>. Oben steht deine <b>Wochenrunde</b>: was diese Woche dran ist. Ein Tipp auf den Kreis hakt eine Aufgabe ab, ein Tipp auf den Text öffnet sie.',
      '<b>Aktionen planen</b>: Im <b>Jahresplan</b> stehen gestrichelt Vorschläge wie Valentinstag, Muttertag oder Weihnachtsgutscheine. Ein Tipp legt die Aktion mit Text, Zeitraum und Aufgaben an.',
      'In der Aktion schreibst du in ein bis drei Sätzen, was du sagen willst, und wählst bei <b>Wo?</b> die Kanäle. <b>Texte aus deinem Satz vorschlagen</b> macht daraus fertige Texte für Instagram, Google, WhatsApp-Status, Facebook, Website und Flyer. <b>Kopieren</b> und dort einfügen.',
      '<b>Aufgaben</b>: <b>Aufgaben vorschlagen</b> plant die Schritte mit Datum. <b>In Google Aufgaben übernehmen</b> legt sie zusätzlich bei deinen Aufgaben ab, mit Erinnerung.',
      '<b>Massenaktion</b>: Wähle bei <b>Wo?</b> „Kundinnen direkt“ und filtere die Kundinnen (Behandlung, zuletzt da, gefunden über). Oder filtere oder suche in der <b>Kundenkartei</b>: Dann erscheint <b>Aktion für diese … Kundinnen starten</b> und nimmt genau die Liste, die du siehst.',
      '<b>Versand</b>: Mails gehen einzeln von info@ raus, mit Abmelde-Hinweis. <b>Alle Mails senden</b> erledigt alle auf einmal. WhatsApp öffnet den Chat mit fertigem Text, abschicken tust du selbst. Kundinnen ohne Einwilligung sprichst du persönlich an und tippst auf <b>Angesprochen</b>.',
      '<b>Gutscheine</b>: <b>+ Gutschein</b>, Betrag oder Behandlung wählen, für wen und von wem. Danach <b>PDF</b> zum Ausdrucken oder Weiterleiten und <b>Rechnung schreiben</b> an die Käuferin.',
      'Gutschein einlösen: In der Rechnung unter „Datum und Bezahlung“ die Nummer bei <b>Gutschein einlösen</b> eintragen. Die Kartei zieht den Betrag ab und bucht ihn vom Gutschein.',
      '<b>Was bringt was?</b> zeigt je Herkunft (Instagram, Empfehlung, Google …), wie viele Kundinnen kamen, wie viele wiederkamen und welchen Umsatz sie bringen. Darunter: Aktionen im Vergleich.',
      '<b>Bewertungen</b>: Wer zufrieden war und noch nicht gefragt wurde. Frag persönlich, gib die <b>Bewertungskarte</b> mit und tippe <b>Gefragt</b>. Antwortvorlagen zum Kopieren stehen darunter.',
      '<b>Wiederkommen</b>: Fällige Nachbehandlungen, Lifts und Kundinnen, die lange nicht da waren. Mit Einwilligung per Mail oder WhatsApp, oder alle zusammen als Aktion.',
      '<b>Freundinnen-Karten</b> und <b>Partnerinnen</b>: Karte für eine zufriedene Kundin als PDF, die Kartei merkt sich, wer wen gebracht hat. Partnerinnen vor Ort pflegst du einmal im Monat.',
      '<b>Treuekarte</b>: Stempel pro bezahltem Besuch, nach 6 Besuchen ist ein Brow Lift geschenkt. Alles dazu im Kapitel Treuekarte.',
      '<b>Teleprompter</b>: Text schreiben, Kamera starten und beim Filmen ablesen. Alles dazu im Kapitel Teleprompter.',
      'In jeder <b>Akte</b> steht unter <b>Extras</b> die Karte <b>Marketing</b>: Aktion für diese Kundin, Treuekarte, Gutschein, Freundinnen-Karte und <b>+ Brauen-Folge</b>.'
    ], faq: [
      ['Wann darf ich Kundinnen Angebote schicken?', 'Nur mit der Einwilligung „Angebote“. Du holst sie in der Akte bei den Einwilligungen: Chip „Angebote“ antippen, „Einwilligung einholen“, die Kundin unterschreibt am iPad. Die Einwilligung „Mail-Erinnerung“ gilt nur für Erinnerungen an Nachbehandlungen.'],
      ['Darf ich für eine Google-Bewertung einen Rabatt geben?', 'Nein. Bitten ist erlaubt, belohnen nicht. Die Freundinnen-Karte ist deshalb kein Dank für Bewertungen.'],
      ['Darf ich Vorher-Nachher-Bilder zeigen?', 'Nur mit der Einwilligung „Veröffentlichung“ der Kundin. Beim Lifting und Waxing ist das unproblematisch. Bei Permanent Make-up sieht der BGH das Tätowieren nicht als Eingriff, für den das Verbot gilt; ganz geklärt ist es aber nicht.'],
      ['Wie lange gilt ein Gutschein?', 'Drei Jahre, gezählt ab Ende des Jahres, in dem er gekauft wurde. Die Kartei schreibt das Datum automatisch drauf.']
    ], tipp: 'Mehr als 30 Minuten pro Woche brauchst du nicht: Wochenrunde abarbeiten, eine Aktion im Monat, Bewertungen persönlich fragen.' },
    { id: 'treue', t: 'Marketing: Treuekarte', k: 'Stempel pro Besuch, beim 7. Besuch ein Brow Lift geschenkt', s: [
      'Die Stempel kommen von selbst: Jede <b>bezahlte Rechnung</b> gibt der Kundin einen Stempel, höchstens einen pro Tag. Testrechnungen, Stornos und Gutscheinkäufe zählen nicht.',
      'Sind <b>6 Stempel</b> voll, legt die Kartei ein Geschenk an: einen Gutschein mit Nummer <b>T-…</b> für ein <b>Brow Lift</b>. Du siehst ihn in der Akte und unter Marketing › Gutscheine.',
      'Beim nächsten Termin schreibst du die Rechnung wie immer und trägst bei <b>Gutschein einlösen</b> die T-Nummer ein. Die Rechnung steht dann auf 0 €. Dieser Besuch gibt keinen Stempel, danach beginnt eine neue Karte.',
      'In der <b>Akte</b> tippst du auf <b>Treuekarte</b>. Dort siehst du die Karte als Bild. <b>Teilen</b> schickt sie am Handy oder iPad per WhatsApp, <b>Per Mail</b> geht sie von info@ raus.',
      'Unter <b>Marketing › Treuekarte</b> siehst du, wem nur noch ein Besuch fehlt und welche Geschenke offen sind. Dort stellst du auch ein: an oder aus, wie viele Besuche, was geschenkt ist und ab welchem Tag Stempel zählen.'
    ], faq: [
      ['Brauchen meine Kundinnen ein Konto oder eine App?', 'Nein. Sie bekommen nur ein Bild ihrer Karte. Es gibt kein Login und keinen QR-Code zum Selbst-Stempeln, deshalb kann auch niemand schummeln oder fremde Daten sehen.'],
      ['Was steht auf dem Bild?', 'Vorname, Stempel, das Geschenk und facecolorconcept.de. Keine Behandlungen, keine Gesundheitsdaten, kein Nachname.'],
      ['Darf ich die Karte einfach verschicken?', 'Mit der Einwilligung „Angebote“ ja. Ohne zeigst du sie im Studio oder schickst sie, wenn die Kundin darum bittet. Erinnerungen wie „nur noch 1 Besuch“ nur mit Einwilligung.'],
      ['Was passiert bei einem Storno?', 'Der Stempel fällt weg. Ein schon angelegtes Geschenk bleibt. Falls es nicht verdient war, stornierst du den T-Gutschein im Marketing.'],
      ['Ist das Geschenk eine Einnahme?', 'Nein. Der T-Gutschein wurde nicht verkauft und taucht nicht beim Jahresabschluss auf. Eingelöst steht die Rechnung auf 0 €.'],
      ['Muss ich die Datenschutzhinweise anpassen?', 'Ja, ein Satz reicht: Für die Treuekarte zähle ich deine bezahlten Besuche und lege nach 6 Besuchen einen Geschenk-Gutschein an. Die Treuekarte steht auch in der Datenauskunft.']
    ], tipp: 'Sag es beim Bezahlen: „Das war dein vierter Stempel, noch zwei, dann ist dein Brow Lift geschenkt.“ Das wirkt mehr als jede Nachricht.' },
    { id: 'prompter', t: 'Marketing: Teleprompter', k: 'Text beim Filmen vom Bildschirm ablesen', s: [
      'Tippe auf <b>Marketing › Teleprompter</b> und dann auf <b>+ Neuer Text</b>. Schreib so, wie du sprichst. Darunter siehst du, wie lang dein Video ungefähr wird und welche Sätze noch nach Papier klingen.',
      'Mit <b>+ Pause</b> und <b>+ Lächeln</b> setzt du dir kleine Regieanweisungen in den Text. <b>+ Betonen</b> hebt ein Wort hervor. Nichts davon wird mitgelesen oder gefilmt.',
      '<b>Mein Tempo messen</b>: Lies einmal laut vor. Die Kartei stellt den Text dann auf dein eigenes Sprechtempo ein.',
      'Den Text kannst du in Ruhe am Notebook schreiben. Er ist danach auch auf iPhone und iPad da.',
      'Tippe auf <b>Starten</b>. Beim ersten Mal fragt das Gerät nach Kamera und Mikrofon: beides <b>erlauben</b>.',
      'Mit <b>Üben</b> läuft nur der Text, es wird nichts aufgenommen. <b>Tempo</b> und <b>Schrift</b> stellst du mit − und + ein, auch mitten in der Aufnahme. Die Kartei merkt sich beides auf diesem Gerät.',
      'Der <b>rote Knopf</b> startet die Aufnahme. Erst zählt es herunter, dann läuft der Text. Lies in der Zeile neben dem kleinen Pfeil, dann schaust du fast in die Kamera.',
      '<b>Der Text wartet auf dich</b>: Er läuft, solange du sprichst. Machst du eine Pause, hält er an. Ein Tipp auf den Text hält ihn ganz an, noch ein Tipp, und es geht weiter. Mit dem Finger kannst du den Text auch schieben.',
      'Ist der Text zu Ende, stoppt die Aufnahme nach gut zwei Sekunden von selbst. Schau dir das Video an und tippe auf <b>Video sichern</b>. Am iPhone wählst du dann noch einmal <b>Video sichern</b>, damit es in deinen Fotos landet.',
      '<b>Mit dem Zusatzbildschirm hinter der Kamera</b>: Bildschirm am iPhone anbringen und die Bildschirmsynchronisierung starten. Im Teleprompter unten links auf <b>Hinten</b> wechseln. Der Zusatzbildschirm zeigt dann dich und den Text. Stell oben rechts den Vorlauf auf <b>10 Sekunden</b>, damit du Zeit hast, dich hinzustellen.',
      'Oben rechts kannst du auf <b>Satz für Satz</b> umstellen. Dann siehst du immer einen Satz hell und den nächsten schon blass. Lies ihn, schau in die Kamera und sag ihn frei.'
    ], faq: [
      ['Wie merkt niemand, dass ich ablese?', 'Stell dich etwa eineinhalb Meter vom Gerät weg, dann sieht man deine Augen kaum wandern. Das Gerät steht auf Augenhöhe. Lies den Text vorher dreimal laut. Und wenn du ein Wort anders sagst als geplant: weiterreden, das klingt echt.'],
      ['Hört die Kartei mit, was ich sage?', 'Sie misst nur, ob es laut oder leise ist, und zwar auf deinem Gerät. Sie versteht keine Wörter und schickt nichts weg.'],
      ['Der Text wartet, obwohl ich spreche.', 'Geh näher ans Gerät oder sprich etwas lauter. Du kannst auch oben rechts „Text läuft weiter“ einstellen.'],
      ['Sieht man den Text im fertigen Video?', 'Nein. Aufgenommen wird nur das Kamerabild mit Ton.'],
      ['Wo liegt das Video?', 'Nur auf deinem Gerät. Die Kartei lädt es nirgendwo hoch. Schließt du den Teleprompter, ohne zu sichern, ist es weg. Deshalb fragt die Kartei vorher nach.'],
      ['Warum sehe ich mich spiegelverkehrt?', 'Mit der vorderen Kamera siehst du dich wie im Spiegel. Im fertigen Video ist alles richtig herum, auch Schrift.'],
      ['Der Text ist auf dem Zusatzbildschirm spiegelverkehrt. Was tun?', 'Manche Zusatzbildschirme spiegeln das Bild. Schalte das am Zusatzbildschirm aus.'],
      ['Die Kamera startet nicht.', 'Schließe andere Apps, die die Kamera benutzen. Hilft das nicht, schließe die Kartei ganz und öffne sie neu, oder öffne sie direkt in Safari.'],
      ['Kann ich mit der normalen iPhone-Kamera filmen?', 'Ja. Wähle beim Text „Nur der Text“ und stell das iPad mit dem Text hinter das iPhone.'],
      ['Darf eine Kundin mit im Bild sein?', 'Nur, wenn sie vorher in die Veröffentlichung eingewilligt hat. Achte auch darauf, dass keine Namen oder Akten zu sehen sind.']
    ], tipp: 'Nicht Wort für Wort ablesen. Schreib kurze Sätze und schau zwischendurch direkt in die Kamera.' },
    { id: 'brows', t: 'Marketing: Brauen-Reihe', k: 'Im Bereich Marketing: deine Reihe „If I could do your Brows“ Schritt für Schritt', s: [
      'Darum geht es: Eine Interessentin schickt dir ein Foto ihrer Brauen. Du zeigst ihr am Bild, wie du sie machen würdest, und veröffentlichst das mit ihrer Erlaubnis auf Instagram.',
      'Leg die Interessentin als Kundin an (Name reicht) und tippe in der Akte unter <b>Extras</b> auf <b>+ Brauen-Folge</b>.',
      '<b>Einwilligung</b>: „Anfrage kopieren“ und als Instagram-Nachricht schicken. Nach dem Ja: Datum eintragen, „volljährig“ antippen, Bildschirmfoto der Antwort hochladen.',
      '<b>Foto und Analyse</b>: Foto hochladen, mit dem Finger in den Kreis schieben, mit zwei Fingern zoomen. „Linien zeichnen“ und „Nummern setzen“, darunter die drei Punkte.',
      '<b>Vorschlag</b>: Behandlung antippen, Begründung schreiben.',
      '<b>Vorschau</b>: Simulation in Procreate machen und das fertige Bild hochladen.',
      '<b>PDF für die Kundin erzeugen</b>: Es liegt danach in der Akte und kann direkt per WhatsApp verschickt werden.',
      'Hat die Kundin Ja gesagt, trag das <b>Freigabe-Datum</b> ein. Erst dann gibt es die <b>6 Bilder für Instagram</b> und die Bildunterschrift.'
    ], tipp: 'Zieht eine Kundin ihr Okay zurück: „Einwilligung zurückgezogen“ tippen, Beitrag auf Instagram löschen, dann „Beitrag gelöscht, Fotos entfernen“.' },
    { id: 'bericht', t: 'Bericht und Nachweis', k: 'Auswertung als PDF, z. B. für die Förderung', s: [
      'Tippe auf <b>Bericht</b> (am iPhone unten unter „Mehr“, am Notebook in der Leiste links).',
      'Wähle den <b>Zeitraum</b>, zum Beispiel „Dieses Quartal“ oder „Eigener Zeitraum“ mit Von und Bis.',
      'Unter <b>Leistungen</b> kannst du auf PMU, Lash Lift, Brow Lift oder Waxing eingrenzen. „Alle“ nimmt alles.',
      'Unter <b>Namen im Bericht</b> wählst du „Abgekürzt“ (Sophia B.) oder „Vollständig“. Für Ämter und Förderstellen reicht meist abgekürzt.',
      '<b>Kundinnen ein- oder ausblenden</b>: Nimm das Häkchen weg bei Testeinträgen oder bei dir selbst. Die Kartei merkt sich das.',
      '<b>Alles lässt sich antippen</b>: Kennzahlen, Leistungen und Monatsbalken zeigen darunter die passenden Behandlungen oder Kundinnen. Ein Tipp auf eine Zeile öffnet die Akte.',
      'Tippe auf <b>PDF herunterladen</b>. Auf dem iPhone findest du es danach in der App <b>Dateien › Downloads</b>, am Computer im Ordner <b>Downloads</b>. Eine Kopie landet in Google Drive unter <b>Administration › Berichte</b>.',
      'Willst du das PDF direkt verschicken, tippe unten auf <b>PDF teilen</b> und wähle Mail oder WhatsApp.',
      'Druck das PDF aus oder öffne es am iPad und <b>unterschreibe</b> unten auf der letzten Seite.'
      , 'Kostenlose Behandlungen an <b>TFP-Models</b> zählen in den Kennzahlen nicht mit. Sie stehen im PDF als eigene Liste.'
    ], tipp: 'Im Bericht stehen nur Datum, Kundin und Leistung. Gesundheitsdaten, Telefonnummern und Fotos sind nie darin. Preise stehen nur im Bereich Umsatz, nie im Nachweis.' },
    { id: 'auswertung', t: 'Meine Auswertung', k: 'Aus den eigenen Behandlungen lernen', s: [
      'Tippe auf <b>Bericht</b> und oben auf <b>Meine Auswertung</b>. „Nachweis“ bringt dich zurück zum Bericht für die Förderung.',
      '<b>Lerntagebuch</b>: zeigt alles, was du im Bogen unter „Nächstes Mal anders“ notiert hast, und was beim Termin danach herauskam.',
      '<b>Ergebnis nach Einstellung</b>: zeigt, bei welcher Einwirkzeit ein Lifting zu stark oder zu schwach wurde und bei welchem Hautbild das Pigment gut hält. Ein Tipp auf eine Zeile zeigt die Behandlungen dahinter.',
      '<b>Dauer</b>: Trag im Bogen oben die Minuten ein, dann siehst du, wie du schneller wirst.',
      '<b>Abgeheilt</b>: Im PMU-Bogen gibt es den Abschnitt „Abgeheilt (nach etwa 4 Wochen)“ und ein Foto „Abgeheilt“. Öffne bei der Nachbehandlung den Bogen vom Ersttermin und trag ein, wie gut das Pigment gehalten hat.',
      '<b>Woher kommen die Kundinnen?</b> Tippe beim Anlegen unter „Weitere Angaben“ oder in der Akte unter „Ändern“ an, wie sie dich gefunden hat. Mehrere Angaben sind möglich.',
      '<b>Google-Bewertung</b>: In der Akte unter <b>Extras</b> tippst du „Darum gebeten“ und später „Erhalten“ an. Die Auswertung zeigt dir zufriedene Kundinnen, die du noch nicht gefragt hast.'
    ], tipp: 'Bei wenigen Behandlungen zeigen die Zahlen nur eine Richtung. Die Auswertung ist nur für dich und steht in keinem PDF.' },
    { id: 'umsatz', t: 'Umsatz', k: 'Was deine Behandlungen einbringen', s: [
      'Tippe auf <b>Bericht</b> und oben auf <b>Umsatz</b>.',
      'Die Zahlen kommen aus dem Feld <b>Preis in €</b> im Behandlungsbogen. Fehlt der Preis, zeigt die Kachel <b>Behandlungen ohne Preis</b>, wo du nachtragen kannst.',
      'Oben wählst du den <b>Zeitraum</b>. Die Kacheln zeigen Umsatz und Schnitt pro Behandlung, die Balken die letzten zwölf Monate.',
      '<b>Je Behandlung</b>: Ein Tipp auf eine Zeile filtert die Liste darunter. In der Liste sortierst du per Tipp auf die Überschrift, oben suchst du nach Namen.',
      'Offene <b>Anzahlungen</b> aus dem Kalender stehen oben als Hinweis. <b>TFP-Behandlungen</b> zählen nicht im Umsatz und stehen in einer eigenen Zeile.'
    ], tipp: 'Die Übersicht rechnet mit den Preisen aus den Bögen. Was wirklich bezahlt wurde, steht im Bereich Rechnungen unter „Für die Steuer“.' },
    { id: 'rechnungen', t: 'Rechnungen', k: 'Schreiben, senden, Zahlung abhaken', s: [
      '<b>Am schnellsten aus der Akte</b>: Nach dem Speichern des Bogens steht in der Akte oben <b>Nach der Behandlung</b>. Ein Tipp auf <b>Schreiben</b>, und Kundin, Leistung, Datum und Preis aus dem Bogen sind schon drin.',
      'Ohne Akte: Bereich <b>Rechnungen</b>, Kachel <b>Neue Rechnung</b>, Namen eintippen und die Kundin antippen.',
      '<b>Leistung</b>: Oben die Gruppe wählen (PMU, Brauen & Wimpern, Waxing) und die Kachel antippen. Zweimal tippen heißt Menge 2. Preis und Text kannst du in der Zeile ändern, zum Beispiel für das Model-Special.',
      '<b>Schon bezahlt?</b> Hat die Kundin mit Karte über SumUp gezahlt, bleibt „Ja, mit Karte (SumUp)“ markiert. Hat sie bar gezahlt, tippst du <b>„Ja, bar erhalten“</b>. Zahlt sie später per Überweisung, tippst du „Nein, noch offen“: Dann stehen deine Bankdaten auf dem PDF.',
      '<b>Anzahlung</b>: Hast du sie im Kalender beim Termin als erhalten eingetragen, zeigt dir die Rechnung, wie viel du noch kassierst. Die Rechnung selbst lautet auf den vollen Betrag.',
      '<b>Mehrere Überweisungen</b>: In der Liste links ankreuzen, <b>Ändern</b>, Zahlart und Tag wählen. Das geht nur bei offenen Rechnungen.',
      '<b>Abschließen</b> (zweimal tippen): Die Rechnung bekommt ihre Nummer, zum Beispiel RE-2026-001, und liegt als PDF in Drive unter <b>Rechnungen</b>. Danach lässt sie sich nicht mehr ändern. Unten steht, was noch fehlt.',
      '<b>Per Mail</b>: Gleich danach fragt die Kartei, ob die Rechnung an die Kundin gehen soll. Text prüfen, <b>Senden</b>. Absender ist info@facecolorconcept.de.',
      '<b>Geld später bekommen</b>: Rechnung antippen, unter „Zahlung eingegangen?“ das Datum wählen und <b>Überweisung</b>, <b>Bar</b> oder <b>Karte</b> antippen.',
      '<b>SumUp abgleichen</b> (einmal im Monat): In SumUp die Transaktionen als CSV herunterladen, hier auswählen, <b>Alle abhaken</b>. Zahlungen ohne Rechnung stehen darunter, mit einem Tipp schreibst du die fehlende Rechnung.',
      '<b>Fehler auf der Rechnung</b>: Unter den Kacheln aufklappen, <b>Stornierung</b>, Rechnung antippen, Grund wählen, <b>Jetzt stornieren</b> (zweimal tippen). Den Knopf findest du auch in jeder abgeschlossenen Rechnung. Die Kartei schreibt eine Stornorechnung mit eigener Nummer, die alte Rechnung bleibt gespeichert.',
      '<b>Für die Steuer</b>: Liste aller Rechnungen mit Betrag, Zahltag und Zahlart. Die fertige Rechnung mit deinen Ausgaben findest du unter <b>Belege</b>, unter den Kacheln aufklappen, <b>Jahresabschluss</b>.',
      '<b>Erst mal ausprobieren?</b> In der <b>Administration</b> die Kachel <b>Testmodus</b> antippen und einschalten. Dann bekommen Rechnungen TEST-Nummern und lassen sich danach alle löschen.'
    ], faq: [
      ['Was muss einmal eingerichtet werden?', 'Unter Einstellungen deine Steuernummer und deine Bankverbindung. Ab 250 € muss die Steuernummer auf der Rechnung stehen, ebenso die Anschrift der Kundin. Die Kartei lässt dich vorher nicht abschließen.'],
      ['Warum steht keine Umsatzsteuer drauf?', 'Als Kleinunternehmerin nach § 19 UStG sind deine Leistungen steuerfrei. Der Satz „Steuerfrei nach § 19 UStG (Kleinunternehmerregelung).“ steht automatisch auf jeder Rechnung.'],
      ['Die Kundin zahlt bar. Was tippe ich?', 'Beim Schreiben „Ja, bar erhalten“. Auf dem PDF steht dann „Betrag am … bar erhalten“. In der Liste für die Steuer steht die Zahlart „Bar“. Die Kartei vermerkt nur, wie die Rechnung bezahlt wurde. Sie ist keine Kasse und zählt kein Wechselgeld. Frag deine Steuerberatung einmal, ob dir das so reicht.'],
      ['Wie probiere ich etwas aus, ohne eine echte Rechnung zu schreiben?', 'Administration, Kachel Testmodus, einschalten. Alle Rechnungen bekommen dann TEST-Nummern und ein Wasserzeichen und zählen nirgends mit. Danach „Testrechnungen löschen“ und den Testmodus beenden. Oben im Bereich Rechnungen siehst du immer, ob er an ist.'],
      ['Was passiert bei einer Stornierung?', 'Die alte Rechnung bleibt unverändert und heißt ab dann „storniert“. Dazu kommt eine Stornorechnung mit dem gleichen Betrag im Minus, eigener Nummer, Datum und Grund. Beide verweisen aufeinander und stehen in der Liste unter <b>Für die Steuer</b>. Rückgängig machen kannst du ein Storno nicht, schreib dann eine neue Rechnung.'],
      ['Warum fragt die Stornierung nach dem Geld?', 'Für die Steuer zählt, wann Geld fließt. <b>Zurückgezahlt</b>: Der Betrag wird am Tag der Rückzahlung abgezogen. <b>Nicht zurückgezahlt</b>: Das Geld gehört zu einer anderen Rechnung, zum Beispiel bei doppelt geschriebenen oder korrigierten. Dann zählt die stornierte Rechnung nicht mit.'],
      ['Die stornierte Behandlung steht unter „Noch keine Rechnung“. Muss das so sein?', 'Nur wenn du noch eine neue Rechnung schreibst. Brauchst du keine, öffne die stornierte Rechnung und tippe auf <b>Keine neue Rechnung nötig</b>.'],
      ['Kann ich eine Rechnung löschen?', 'Entwürfe ja, abgeschlossene Rechnungen nie. Das schreibt das Finanzamt so vor. Fehler korrigierst du mit <b>Stornierung</b>. Testrechnungen aus dem Testmodus darfst du jederzeit löschen.'],
      ['Wann muss die Kundin zahlen?', 'Sofort. Ohne andere Absprache ist eine Rechnung nach dem Gesetz sofort fällig. Auf der Rechnung steht außerdem: Wer innerhalb von 30 Tagen nicht zahlt, kommt ohne Mahnung in Verzug. Bei Privatkundinnen gilt das nur mit genau diesem Hinweis. Ein anderes Zahlungsziel stellst du unter Einstellungen ein.'],
      ['Wie lange muss ich Rechnungen aufheben?', 'Acht Jahre, gezählt ab Ende des Jahres, in dem die Rechnung geschrieben wurde. Die PDFs liegen in Drive und sind in deiner Sicherung enthalten.'],
      ['Was passiert mit den alten Rechnungen aus Lexware?', 'Die bleiben in Lexware bzw. als PDF-Export bei dir. Nimm hier ein anderes Kürzel als in Lexware (zum Beispiel FCC-), dann gibt es keine Nummer doppelt.']
    ], tipp: 'Die Kartei ersetzt das Rechnungsschreiben und rechnet unter Belege deinen Jahresabschluss aus. Ein Kassenbuch für Bargeld ohne Rechnung führt sie nicht. Lass den Ablauf einmal von einer Steuerberatung anschauen, bevor du Lexware kündigst.' },
    { id: 'belege', t: 'Belege', k: 'Fotografieren, prüfen, fertig', s: [
      'Bereich <b>Belege</b>, dann <b>Beleg fotografieren</b>. Leg den Beleg flach hin, gutes Licht, alle vier Ecken im Bild.',
      'Rechnungen aus dem Postfach: <b>Dateien hochladen</b>. Du kannst viele auf einmal auswählen, am Notebook auch einfach hineinziehen. PDF, Fotos und E-Rechnungen (XML) gehen.',
      'Die Kartei liest Händler, Datum, Betrag und Rechnungsnummer. <b>Orange</b> heißt: Schau genau hin.',
      '<b>Wofür war das?</b> Kachel antippen. Beim nächsten Beleg vom selben Händler ist sie schon ausgewählt.',
      '<b>Mehrere auf einmal</b>: In der Liste links ankreuzen, dann <b>Ändern</b>. So ordnest du Belege neu ein oder trägst den Zahltag ein. Belege aus einem abgeschlossenen Jahr änderst du einzeln.',
      '<b>Passt</b> antippen. Der Beleg bekommt seine Nummer und liegt in Drive unter <b>Belege</b>, sortiert nach Jahr. Dann kommt der nächste.',
      'Viele auf einmal? <b>Sichere übernehmen</b> bucht alle, bei denen nichts unklar ist.',
      '<b>Noch nicht bezahlt?</b> „Nein, noch offen“ antippen und das Zahlungsziel eintragen. Die Übersicht erinnert dich. Nach dem Bezahlen in der Liste auf <b>bezahlt?</b> tippen.',
      'Nur zum Teil fürs Studio, zum Beispiel dein Handy? Unter <b>Mehr Angaben</b> den Anteil antippen.',
      '<b>Fahrt oder ohne Beleg</b>: Autofahrten zum Kurs mit 0,30 € je Kilometer, alte Einnahmen aus Lexware, verlorene Belege.',
      '<b>Fehlt noch etwas?</b> Hier meldet sich die Kartei, wenn ein Abo oder die SumUp-Gebühr fehlt. „Passt so“ blendet die Zeile aus.'
    ], faq: [
      ['Sieht eine Kundin meine Belege, wenn sie ihre Daten anfordert?', 'Nein. Belege liegen in einer eigenen Datei und einem eigenen Ordner und kennen keine Kundin. In der Datenauskunft stehen nur ihre eigenen Angaben und ihre eigenen Rechnungen. Schreib deshalb bei Belegen keine Kundennamen in die Felder.'],
      ['Wer liest meine Belege?', 'Nur dein eigenes Google Drive. Es macht aus dem Foto kurz ein Textdokument, die Kartei liest es und löscht es sofort. Ein weiterer Dienst ist nicht beteiligt.'],
      ['Es wurde nichts erkannt.', 'Der Beleg ist trotzdem gespeichert. Trag Händler, Betrag und Datum selbst ein. Bei blassen Kassenbons hilft ein neues Foto mit mehr Licht.'],
      ['Darf ich das Papier wegwerfen?', 'Heb es erst einmal auf. Wegwerfen ist nur erlaubt, wenn dein Ablauf schriftlich beschrieben ist (Verfahrensdokumentation). Belege musst du acht Jahre aufbewahren. Kassenbons verblassen, also gleich fotografieren.'],
      ['Kann ich einen Beleg löschen?', 'Solange er unter „Bitte prüfen“ steht, ja. Danach nur noch aussortieren: Er zählt nicht mehr mit, bleibt aber mit Nummer erhalten. Das Finanzamt will keine Lücken sehen.'],
      ['Das Gerät hat über 800 € gekostet. Was heißt das?', 'Über 800 € ohne Umsatzsteuer (952 € auf der Rechnung bei 19 %) wird der Preis auf die Jahre der Nutzung verteilt. Du tippst die Jahre an, die Kartei rechnet jedes Jahr den richtigen Teil. Computer und iPad darfst du im ersten Jahr voll absetzen. Bist du dir bei den Jahren unsicher, frag die Steuerberatung.'],
      ['Was bedeutet „Umsatzsteuer für Anbieter im Ausland“?', 'Manche Anbieter wie Google oder Meta schreiben Rechnungen aus Irland ohne Umsatzsteuer, mit dem Hinweis „Reverse Charge“. Dann schuldest du die 19 % selbst, auch als Kleinunternehmerin. Frag beim Finanzamt oder der Steuerberatung, wie du das anmeldest. Zahlst du die Steuer, trägst du sie unter „Umsatzsteuer gezahlt“ ein.'],
      ['Warum zählt der Umbau nicht mit?', 'Beim Umbau im eigenen Haus gelten besondere Regeln. Die Belege liegen sicher bereit. Lass einmal klären, was zählt, und stell sie dann auf „Studio & Strom“ oder „Geräte & Möbel“ um.'],
      ['Warum ist der SumUp-Betrag auf dem Konto kleiner?', 'SumUp zieht die Gebühr ab. Eingenommen hast du trotzdem den vollen Betrag, die Gebühr ist eine Ausgabe. Lade deshalb jeden Monat die Gebührenabrechnung hoch.']
    ], tipp: 'Am wenigsten Arbeit macht es, wenn du jeden Beleg sofort fotografierst.' },
    { id: 'jahresabschluss', t: 'Jahresabschluss', k: 'Einnahmenüberschussrechnung auf Knopfdruck', s: [
      'Bereich <b>Belege</b>, unter den Kacheln aufklappen, <b>Jahresabschluss</b>, oben das Jahr wählen.',
      'Du siehst Einnahmen, Ausgaben und Gewinn. Die Einnahmen kommen von selbst aus deinen bezahlten <b>Rechnungen</b>.',
      '<b>Vorher noch</b> zeigt, was fehlt. Einfach von oben nach unten antippen.',
      'Zeile antippen: Darunter stehen alle Belege, die dazugehören.',
      '<b>Jahresabschluss erstellen</b>. Danach <b>Alles speichern</b>: ein Paket mit der Einnahmenüberschussrechnung als PDF, zwei Tabellen und allen Nachweisen. PDF und Tabellen liegen auch in Drive unter Belege.',
      '<b>In ELSTER übertragen</b> antippen, am besten am Notebook mit zwei Fenstern nebeneinander. In ELSTER das Formular <b>Einnahmenüberschussrechnung (Anlage EÜR)</b> öffnen.',
      'Zeile für Zeile: hier <b>Kopieren</b>, dort einfügen. Das Häkchen kommt von selbst. Du kannst jederzeit aufhören und später weitermachen.',
      'Am Ende <b>vergleichen</b>: Der Gewinn in ELSTER muss auf den Cent gleich sein. Erst dann absenden.',
      'Das Paket auf deinem Rechner aufheben oder der Steuerberatung geben.'
    ], faq: [
      ['Was zählt wann?', 'Es zählt der Tag, an dem Geld geflossen ist. Rechnung im Dezember geschrieben, im Januar bezahlt: gehört ins neue Jahr. Bei Geräten und Möbeln zählt der Kauftag. Ausnahme: Regelmäßige Zahlungen wie das Telefon, die rund um den Jahreswechsel (22.12. bis 10.1.) fällig sind und bezahlt werden, gehören ins Jahr, für das sie gedacht sind.'],
      ['Und die Einnahmen, die noch in Lexware stehen?', 'Entweder die Rechnungen als PDF unter Belege hochladen und auf „Einnahme“ stellen, oder unter „Fahrt oder ohne Beleg“ als eine Summe nachtragen. Was schon unter Rechnungen steht, nicht noch einmal eintragen.'],
      ['Gehört der Gründungszuschuss hinein?', 'Nein, er ist steuerfrei. Auch eigenes Geld, das du ins Studio steckst, ist keine Einnahme.'],
      ['Kann ich die Datei nicht einfach in ELSTER hochladen?', 'Nein, ELSTER bietet für die Anlage EÜR keinen Datei-Import an. Direkt senden dürfen nur Steuerprogramme, die dafür bei ELSTER angemeldet sind. Deshalb gibt es hier die Seite zum Kopieren.'],
      ['Was brauche ich für ELSTER?', 'Ein Benutzerkonto auf elster.de. Leg es früh an, denn der Aktivierungscode kommt mit der Post.'],
      ['Ein Häkchen ist plötzlich weg.', 'Dann hat sich der Betrag geändert, zum Beispiel durch einen neuen Beleg. Trag den neuen Wert in ELSTER ein.'],
      ['Bis wann muss das fertig sein?', 'Für 2026 bis zum 2. August 2027. Mit Steuerberatung hast du länger Zeit.'],
      ['Ich habe nach dem Abschluss noch einen Beleg gefunden.', 'Normal eintragen. Im Jahresabschluss steht dann, dass sich etwas geändert hat. Einmal neu erstellen.']
    ], tipp: 'Lass den ersten Jahresabschluss einmal von einer Steuerberatung ansehen. Danach weißt du, dass alles richtig eingeordnet ist.' },
    { id: 'admin', t: 'Administration', k: 'Material, Mail-Texte, Sicherung, Testmodus', s: [
      'Tippe auf <b>Administration</b> (am iPhone unten unter „Mehr“, am Notebook in der Leiste links). Vier Kacheln: <b>Sicherung</b>, <b>Material</b>, <b>Mail-Texte</b> und <b>Testmodus</b>.',
      '<b>Material</b>: Oben zwischen Pigmente, Geräte und Nadeln & Module wechseln. <b>+ Pigment</b> öffnet das Formular: Name, Marke, Farbe, Bereich, Charge und Haltbar bis. Pro Flasche mit eigener Charge ein Eintrag.',
      'Der <b>Stern</b> macht einen Eintrag zum Favoriten, er steht dann im Bogen vorne. Überschriften antippen sortiert, das Suchfeld filtert.',
      '<b>Aufgebraucht</b>: Eintrag ändern, dann <b>Aufgebraucht / nicht mehr nutzen</b>. Er verschwindet aus dem Bogen, bleibt aber für die Rückverfolgung gespeichert. Mehrere auf einmal: links ankreuzen, dann <b>Ändern</b>.',
      '<b>Rückruf eines Herstellers</b>: In der Spalte <b>Kundinnen</b> steht, wie viele Kundinnen diese Charge bekommen haben. Ein Tipp zeigt sie in der Kartei.',
      '<b>Mail-Texte</b>: Pflegehinweise je Behandlung und Erinnerungen. Aufklappen, Text ändern, Speichern. <b>Standardtext wiederherstellen</b> holt den ursprünglichen Text zurück.',
      '<b>Testmodus</b>: Einschalten, dann Rechnungen ausprobieren. Sie bekommen TEST-Nummern und zählen nirgends mit. Danach <b>Testrechnungen löschen</b> und <b>Testmodus beenden</b>.'
    ], tipp: 'Die Pflegetexte stammen aus deinen Formularen. Bitte prüf vor allem den Text für Lippen und ergänze, was du dort zusätzlich sagst.' },
    { id: 'sicherung', t: 'Sicherung auf dem Rechner', k: 'Alles verschlüsselt, mit eigenem Passwort', s: [
      'Am besten am <b>Notebook</b>: <b>Administration</b> öffnen und auf <b>Sicherung</b> tippen.',
      'Denk dir ein <b>Passwort</b> mit mindestens 10 Zeichen aus, zum Beispiel einen Satz aus vier Wörtern. <b>Schreib es auf Papier</b> und leg es an einen sicheren Ort. Ohne Passwort lässt sich die Sicherung nie mehr öffnen.',
      'Passwort zweimal eintippen und auf <b>Sicherung erstellen</b> tippen. Die Kartei lädt alle Akten, Fotos und Dokumente, packt sie zusammen und verschlüsselt sie. Je nach Anzahl der Fotos dauert das ein bis fünf Minuten.',
      'Die Datei heißt zum Beispiel <b>Facecolorconcept-Sicherung-2026-11-23.html</b> und liegt in deinen Downloads. Leg sie in einen festen Ordner, zum Beispiel <b>Dokumente/Sicherungen</b>, und zusätzlich auf einen <b>USB-Stick</b>.',
      '<b>Öffnen</b>: Doppelklick auf die Datei, Passwort eingeben, <b>Entschlüsseln</b>. Der Browser speichert eine ZIP-Datei mit allem. Das geht ohne Internet und ohne die Kartei.',
      '<b>Prüfen</b>: Unter „Sicherung prüfen“ die Datei wählen und das Passwort eintippen. Die Kartei zeigt, wie viele Akten und Fotos drin sind.',
      'Mach das <b>einmal im Monat</b>. Die Übersicht erinnert dich, wenn die letzte Sicherung älter als 30 Tage ist.'
    ], tipp: 'Verschlüsselt mit AES-256. Wer die Datei findet, kann ohne Passwort nichts lesen. Das Passwort speichert die Kartei nirgends.' },
    { id: 'archiv', t: 'Archivieren statt Löschen', k: 'Nichts geht verloren', s: [
      'In der Akte unter <b>Extras</b> auf <b>Akte archivieren</b>, dann noch einmal bestätigen.',
      'Die Akte bleibt vollständig erhalten, taucht aber nicht mehr in Übersicht, Liste und Tabelle auf.',
      'Unter der Kundenliste: <b>Archiv anzeigen</b>. Dort öffnest du die Akte und tippst auf <b>Wiederherstellen</b>.',
      'Die globale Suche findet auch archivierte Kundinnen.'
    ] },
    { id: 'sicherheit', t: 'Datenschutz und Sicherheit', k: 'Wo deine Daten liegen', s: [
      'Alle Akten, Fotos und Dokumente liegen nur in <b>deinem Google-Drive-Ordner</b>. Die Kartei selbst speichert nichts auf fremden Servern.',
      'Der Ordner muss auf <b>„Eingeschränkt“</b> stehen (in Drive: Teilen → Allgemeiner Zugriff). Nie „Jeder mit dem Link“.',
      'In Google Kontakte, Aufgaben und Kalender landen nur Name, Telefon, E-Mail und Titel, <b>nie Gesundheitsdaten</b>. Schreib auch in Aufgaben-Notizen keine Gesundheitsdaten.',
      'Schütz dein iPhone mit <b>Code und Face ID</b> und dein Google-Konto mit <b>Bestätigung in zwei Schritten</b>.',
      'Melde dich an fremden Geräten immer <b>ab</b>.',
      'Verlangt eine Kundin <b>Auskunft über ihre Daten</b>: Akte öffnen, unter <b>Extras</b> auf <b>Datenauskunft (PDF)</b> tippen. Das PDF enthält alles, was über sie gespeichert ist, und ihre Rechte. Gib es nur ihr persönlich, zum Beispiel per E-Mail an ihre eigene Adresse.',
      'Allergien und Kontraindikationen sind Gesundheitsdaten. Mit <b>Google Workspace</b> bekommst du einen Vertrag zur Auftragsverarbeitung mit Google, mit einem privaten Gmail-Konto nicht.',
      'Die <b>automatische Erkennung</b> in der Beratung läuft nur auf deinem Gerät. Die Dateien dafür liegen im eigenen Projekt, kein Foto geht an Google oder andere.',
      'Mach regelmäßig eine <b>verschlüsselte Sicherung</b> auf deinen Rechner (siehe „Sicherung auf dem Rechner“).'
    ] },
    { id: 'probleme', t: 'Wenn etwas nicht klappt', k: 'Häufige Fragen', faq: [
      ['Ich sehe noch die alte Ansicht.', 'App ganz schließen (vom unteren Rand hochwischen und wegschieben) und neu öffnen.'],
      ['„Kartei-Ordner nicht erreichbar“', 'Abmelden und mit info@facecolorconcept.de neu anmelden, dabei alle Häkchen setzen.'],
      ['Aufgaben werden nicht geladen.', 'Einmal abmelden und neu anmelden, dabei das Häkchen „Aufgaben“ setzen.'],
      ['Eine Kundin fehlt auf dem iPhone.', 'Oben rechts auf den Pfeil im Kreis tippen. Das lädt alles neu, auch die Google Kontakte.'],
      ['Ein neuer Google-Kontakt erscheint nicht.', 'Prüfen, ob der Kontakt das Label „Facecolorconcept“ hat. Dann neu laden.'],
      ['Die Erinnerung kommt nicht aufs Handy.', 'Google-Kalender-App installieren und Mitteilungen erlauben, oder das Studio-Konto unter Einstellungen → Kalender → Accounts einrichten.'],
      ['Ich habe das Passwort der Sicherung vergessen.', 'Dann lässt sich diese Sicherung nicht mehr öffnen, auch nicht von mir. Mach gleich eine neue Sicherung mit einem neuen Passwort und schreib es auf.'],
      ['„Automatisch erkennen“ findet kein Gesicht.', 'Foto von vorne nehmen, Gesicht gut beleuchtet und nicht zu klein im Bild. Klappt es nicht, setzt du die Punkte von Hand. Auf sehr alten iPads kann die Erkennung fehlen.'],
      ['Das Anmeldefenster öffnet sich nicht.', 'In Safari den Popup-Blocker für die Kartei ausschalten (Einstellungen → Safari → Popups blockieren).'],
      ['Beim Mail-Versand kommt „Google-Fenster konnte nicht geöffnet werden“.', 'Noch einmal auf „Senden“ tippen. Beim ersten Versand fragt Google einmal, ob die Kartei Mails über info@facecolorconcept.de senden darf. Dort das Häkchen setzen.']
    ] }
  ];

  let offen = null;
  function render() {
    const el = document.getElementById('mod-hilfe');
    if (!el) return;
    const th = THEMEN.find(t => t.id === offen);
    el.innerHTML = th ? `
      <button class="back" style="display:block" data-zurueck>← Alle Themen</button>
      <div class="panel card hilfe-thema">
        <span class="label">Hilfe</span><h1>${esc(th.t)}</h1>
        ${th.s ? `<ol class="hsteps">${th.s.map(x => `<li>${x}</li>`).join('')}</ol>` : ''}
        ${th.faq ? `<div class="hfaq">${th.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>` : ''}
        ${th.tipp ? `<div class="banner"><span>${th.tipp}</span></div>` : ''}
      </div>
      <div class="row">${(() => { const i = THEMEN.indexOf(th); return `${i > 0 ? `<button class="btn ghost small" data-thema="${THEMEN[i - 1].id}">← ${esc(THEMEN[i - 1].t)}</button>` : ''}${i < THEMEN.length - 1 ? `<button class="btn small" data-thema="${THEMEN[i + 1].id}">${esc(THEMEN[i + 1].t)} →</button>` : ''}`; })()}</div>`
      : `<div class="hello"><h1>Hilfe</h1><p>Wähle ein Thema. Jede Anleitung geht Schritt für Schritt.</p></div>
      <div class="htiles">${THEMEN.map((t, i) => `<button class="panel htile" data-thema="${t.id}"><span class="hn">${i + 1}</span><b>${esc(t.t)}</b><span class="cmeta">${esc(t.k)}</span></button>`).join('')}</div>`;
    el.querySelectorAll('[data-thema]').forEach(b => b.onclick = () => { offen = b.dataset.thema; render(); window.scrollTo(0, 0); });
    const z = el.querySelector('[data-zurueck]'); if (z) z.onclick = () => { offen = null; render(); };
  }
  FCC.hilfe = id => { offen = THEMEN.some(t => t.id === id) ? id : null; FCC.show('hilfe'); };

  const st = document.createElement('style');
  st.textContent = '.htiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}@media(max-width:520px){.htiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.htile{min-height:0;min-width:0;padding:12px}.htile b{font-size:18px}.htile b,.htile .cmeta{max-width:100%;overflow-wrap:anywhere;hyphens:auto}}' +
    '.htile{text-align:left;padding:16px;display:flex;flex-direction:column;gap:4px;cursor:pointer;font:inherit;color:inherit;min-height:110px;transition:border-color .15s,transform .15s}' +
    '.htile:hover{border-color:var(--rose);transform:translateY(-2px)}.htile b{font-family:var(--display);font-size:21px;font-weight:600;line-height:1.2}' +
    '.hn{width:28px;height:28px;border-radius:50%;background:var(--rose-soft);color:var(--rose-ink);font-size:13px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;margin-bottom:4px}' +
    '.hilfe-thema h1{margin-bottom:6px}.hsteps{margin:14px 0 0;padding:0;list-style:none;counter-reset:h}' +
    '.hsteps li{counter-increment:h;position:relative;padding:12px 0 12px 46px;border-top:1px solid var(--line);line-height:1.55}.hsteps li:first-child{border-top:0}' +
    '.hsteps li::before{content:counter(h);position:absolute;left:0;top:10px;width:30px;height:30px;border-radius:50%;background:var(--rose);color:#fff;font-weight:600;font-size:14px;display:flex;align-items:center;justify-content:center}' +
    '.hsteps b{font-weight:600}.hfaq details{border-top:1px solid var(--line);padding:12px 0}.hfaq details:first-child{border-top:0}' +
    '.hfaq summary{cursor:pointer;font-weight:500}.hfaq p{margin:8px 0 0;color:var(--muted)}';
  document.head.append(st);

  FCC.register && FCC.register({ id: 'hilfe', titel: 'Hilfe', el: 'mod-hilfe', order: 9, render,
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>' });
})();
