(() => {
  "use strict";
  // Beschickung: Jahrmarkt Nord, Screenshot vom 23.12.2026 (vorläufig).
  // Die Stadt bestätigt den Termin, noch nicht die konkrete Beschickung.
  const slug="hamburg-fruehlingsdom-2027", prefix="fruehlingsdom27-";
  const official="https://www.hamburg.de/freizeit/dom/termine-337422";
  const lineupCredit="Jahrmarkt Nord · Beschickung vom 23.12.2026 (vorläufig)";
  const rawRides=[
  {
    "id": "maverick",
    "name": "Maverick",
    "operator": "Wilhelm & Vorlop",
    "zone": "Achterbahnen",
    "type": "Inverted-Achterbahn",
    "description": "Als Premiere gemeldete mobile Inverted-Achterbahn. Der endgültige Premierentermin ist noch nicht offiziell bestätigt.",
    "imageUrl": "https://themeparkfreaks.eu/wp-content/uploads/2026/05/Untitled-26-1.webp",
    "imageCredit": "Vorlop/Wilhelm KG · Projektvisualisierung via Themeparkfreaks",
    "imageSourceUrl": "https://themeparkfreaks.eu/2026/06/nieuwe-afbeelding-van-duitse-hangende-achtbaan-maverick-onthuld/",
    "new2027": true
  },
  {
    "id": "wilde-maus-xxl",
    "name": "Wilde Maus XXL",
    "operator": "Eberhard",
    "zone": "Achterbahnen",
    "rideIndexUrl": "https://ride-index.de/2012/07/22/wilde-maus-xxl/",
    "imageUrl": "https://ride-index.de/wp-content/uploads/2012/07/WILDEMAUSXXL-Eberhardt2026.jpg",
    "imageCredit": "Ride-Index",
    "imageSourceUrl": "https://ride-index.de/2012/07/22/wilde-maus-xxl/",
    "manufacturer": "Mack",
    "type": "Wilde Maus XXL",
    "year": "1995, erweitert 2012",
    "dimensions": "54,5 × 34 m",
    "capacity": "10 Gondeln",
    "new2027": false
  },
  {
    "id": "nordman-viking-coaster-2",
    "name": "Nordman Viking Coaster 2.0",
    "operator": "Schwerin",
    "zone": "Achterbahnen",
    "type": "Achterbahn",
    "description": "Als Premiere gemeldete Achterbahn. Keine technischen Daten der früheren Nordmann-Anlage übernommen.",
    "new2027": true
  },
  {
    "id": "kuddel-der-hai",
    "name": "Kuddel der Hai",
    "operator": "Heinen",
    "zone": "Achterbahnen",
    "imageUrl": "https://www.hamburg.de/resource/image/563958/landscape_ratio16x9/714/402/c2b25dd7c77b49a20ff94e83e2f763b9/3ADE4D46BE8F34809F40B5CFB0E4C982/kuddel-der-hai.jpg",
    "imageCredit": "Hamburger DOM · Kuddel der Hai Heinen",
    "imageSourceUrl": "https://www.hamburg.de/freizeit/dom/attraktionen",
    "type": "Familienachterbahn",
    "description": "Der freundliche Hai nimmt große und kleine Coasterfans auf eine kurvenreiche Tour mit.",
    "new2027": false
  },
  {
    "id": "atlantis-rafting",
    "name": "Atlantis Rafting",
    "operator": "J. Vorlop",
    "zone": "Wasserbahn",
    "rideIndexUrl": "https://ride-index.de/2006/11/08/atlantis-rafting/",
    "imageUrl": "https://ride-index.de/wp-content/uploads/2006/11/ATLANTISRAFTING_Vorlop2025.jpg",
    "imageCredit": "Ride-Index",
    "imageSourceUrl": "https://ride-index.de/2006/11/08/atlantis-rafting/",
    "manufacturer": "Fabbri",
    "type": "Wildwasser-Rafting",
    "year": 2006,
    "dimensions": "22 × 50 × 15 m",
    "height": "15 m",
    "capacity": "40 Personen in 10 Rundbooten",
    "new2027": false
  },
  {
    "id": "mein-rad",
    "name": "Mein Rad",
    "operator": "Greier",
    "zone": "Fahrgeschäfte",
    "rideIndexUrl": "https://ride-index.de/2005/01/13/riesenrad-steiger/",
    "imageUrl": "https://ride-index.de/wp-content/uploads/2005/01/MEINRAD_Greier2025-4.jpg",
    "imageCredit": "Ride-Index",
    "imageSourceUrl": "https://ride-index.de/2005/01/13/riesenrad-steiger/",
    "manufacturer": "Kocks",
    "type": "Riesenrad",
    "year": 1980,
    "dimensions": "25 × 27,5 × 60 m",
    "height": "60 m",
    "capacity": "420 Personen in 42 Gondeln",
    "new2027": false
  },
  {
    "id": "ballonfahrt",
    "name": "Balloonfahrt",
    "operator": "Heitkamp-Krakor",
    "zone": "Fahrgeschäfte",
    "imageUrl": "https://www.hamburg.de/resource/image/563942/landscape_ratio16x9/1240/697/f06b2fd0a2ef794a158cadafa6e60b68/D1F547D619B8B56C448990379232ECCC/ballonfahrt.jpg",
    "imageCredit": "Hamburger DOM · Ballonfahrt",
    "imageSourceUrl": "https://www.hamburg.de/freizeit/dom/attraktionen",
    "type": "Familien-Rundfahrgeschäft",
    "description": "Bunte Ballongondeln kreisen über dem Platz – eine gemütlichere Runde für Familien und Einsteiger.",
    "new2027": false
  },
  {
    "id": "nordic-tower",
    "name": "The Nordic Tower",
    "operator": "Nülken",
    "zone": "Fahrgeschäfte",
    "manufacturer": "Funtime",
    "rideIndexUrl": "https://ride-index.de/2024/05/07/nordic-tower/",
    "imageUrl": "https://cdn.coaster.cloud/attractions/A1/AE/A1AES4ck2dMYNhDNoLxfZt.jpg?class=large",
    "imageCredit": "coaster.cloud · Nordic Tower Nülken",
    "imageSourceUrl": "https://www.ummet-eck.de/regionen/101872-Nordic-Tower-Nuelken-/",
    "imageFallbackUrls": [
      "https://www.nordic-tower.de/images/992/10683255/bedc7855d539134ce14da8db2c27d5a814c36d05.jpg"
    ],
    "type": "Starflyer / Hochkettenflieger",
    "description": "Hoch oben über dem Hamburger DOM drehen sich die Sitze im freien Luftzug mit weitem Blick auf die Lichter.",
    "new2027": false
  },
  {
    "id": "evolution",
    "name": "Evolution",
    "operator": "Fackler",
    "zone": "Fahrgeschäfte",
    "manufacturer": "KMG",
    "year": 2023,
    "capacity": "32 Personen",
    "dimensions": "bis 65 m Höhe",
    "height": "65 m",
    "speedKmh": 140,
    "gForce": 4.5,
    "technicalSourceUrl": "https://www.hamburg.de/politik-und-verwaltung/behoerden/bwai/aktuelles/pressemeldungen/winterdom-2024-mit-drei-neuheiten-986394",
    "rideIndexUrl": "https://ride-index.de/2024/03/06/evolution-fackler/",
    "imageUrl": "https://le-cdn.website-editor.net/bb5c9f2b6feb489e9d5d5b63b93ca5bf/dms3rep/multi/opt/2024-03-22-Hamburg-Premiere-auf-dem-DOM-offenblende-MME-0140-1920w.jpg",
    "imageCredit": "Evolution Fackler · Betreiberfoto vom Hamburger DOM",
    "imageSourceUrl": "https://www.evolution-flight.com/",
    "imageFallbackUrls": [
      "https://i.postimg.cc/kgMFKzgK/HHDOM-24-167.jpg"
    ],
    "type": "Speed 32",
    "description": "Ein mächtiger Doppelarm rotiert mit weit außen angeordneten Gondeln: spektakuläre Überschläge und Steampunk-Optik.",
    "new2027": false
  },
  {
    "id": "airwolf",
    "name": "Airwolf",
    "operator": "T. Weber",
    "zone": "Fahrgeschäfte",
    "rideIndexUrl": "https://ride-index.de/2005/01/03/airwolf/",
    "imageUrl": "https://ride-index.de/wp-content/uploads/2005/01/AIRWOLF_Weber2024R.jpg",
    "imageCredit": "Ride-Index",
    "imageSourceUrl": "https://ride-index.de/2005/01/03/airwolf/",
    "manufacturer": "Mondial",
    "type": "Inferno",
    "year": 1996,
    "dimensions": "21 × 26 × max. 25 m",
    "height": "max. 25 m",
    "capacity": "38 Personen",
    "new2027": false
  },
  {
    "id": "konga",
    "name": "XXL Konga",
    "operator": "S. Küchenmeister",
    "zone": "Fahrgeschäfte",
    "dimensions": "bis 45 m Höhe",
    "imageUrl": "https://cranger-weihnachtszauber.de/wp-content/uploads/2022/11/Konga-426x284-1.jpg",
    "imageCredit": "Cranger Weihnachtszauber · KONGA (Küchenmeister)",
    "imageSourceUrl": "https://cranger-weihnachtszauber.de/attraktionen/",
    "imageFallbackUrls": [],
    "type": "XXL-Großschaukel",
    "new2027": false
  },
  {
    "id": "the-real-nessy",
    "name": "The real Nessy",
    "operator": "Markmann",
    "zone": "Fahrgeschäfte",
    "manufacturer": "Kalbfleisch (D)",
    "year": 1978,
    "capacity": "50 Personen",
    "dimensions": "22 × 9 m",
    "rideIndexUrl": "https://ride-index.de/2005/01/11/nessy/",
    "imageUrl": "https://www.medienwerkstatt-online.de/lws_wissen/bilder/35984-1.jpg",
    "imageCredit": "Medienwerkstatt Mühlacker",
    "imageSourceUrl": "https://www.medienwerkstatt-online.de/lws_wissen/vorlagen/showcard.php?id=35984",
    "type": "Großschaukel",
    "new2027": false
  },
  {
    "id": "shaker",
    "name": "Shaker",
    "operator": "Wilhelm KG",
    "zone": "Fahrgeschäfte",
    "manufacturer": "Mondial",
    "year": 1992,
    "capacity": "40 Personen",
    "rideIndexUrl": "https://ride-index.de/2005/01/13/shaker-wilhelm/",
    "imageUrl": "https://img.zeit.de/news/2025-03/21/hamburger-fruehlingsdom-eroeffnet-image-group/square__960x960",
    "imageCredit": "dpa / DIE ZEIT · Shaker auf dem Hamburger DOM",
    "imageSourceUrl": "https://www.zeit.de/news/2025-03/21/hamburger-fruehlingsdom-eroeffnet",
    "type": "Shake R5",
    "description": "Gondelkreuze und Drehscheibe erzeugen gemeinsam ein wildes Fahrgefühl – dazu Licht und Musik am Heiligengeistfeld.",
    "new2027": false
  },
  {
    "id": "dom-dancer",
    "name": "Dom Dancer",
    "operator": "Ro. Rasch",
    "zone": "Fahrgeschäfte",
    "imageUrl": "https://www.hamburg.de/resource/image/336264/landscape_ratio16x9/1240/697/cd3b1faf15028b9d8a3cc29f9a7c5763/D86415A8ECC28E4B8C8D3790F7B140E8/hamburg-de-img-1172.jpg",
    "imageCredit": "Hamburger DOM · Dom Dancer Rasch",
    "imageSourceUrl": "https://www.hamburg.de/freizeit/dom/attraktionen",
    "type": "Rundfahrgeschäft",
    "description": "Hamburger DOM-Klassiker: Musik, Licht und temporeiche Drehbewegungen direkt an der Reeperbahn-Nachbarschaft.",
    "new2027": false
  },
  {
    "id": "inception",
    "name": "Inception",
    "operator": "Weber & Tröger",
    "zone": "Fahrgeschäfte",
    "description": "Als Premiere für den Frühlingsdom gemeldet. Weitere technische Angaben stehen noch aus.",
    "new2027": true
  },
  {
    "id": "big-monster",
    "name": "Big Monster",
    "operator": "Krameyer",
    "zone": "Fahrgeschäfte",
    "manufacturer": "Schwarzkopf (D)",
    "year": 1981,
    "capacity": "50 Personen · 25 Gondeln",
    "dimensions": "22 × 22,5 m",
    "rideIndexUrl": "https://ride-index.de/2005/01/04/big-monster/",
    "imageUrl": "https://www.ummet-eck.de/Bilder/fotosets/1024/1-big-monster-rheinkirmes-c-ummeteck-christian-schoen.jpg",
    "imageCredit": "Ummet-Eck · Christian Schön",
    "imageSourceUrl": "https://www.ummet-eck.de/",
    "type": "Monster 3",
    "new2027": false
  },
  {
    "id": "voodoo-jumper",
    "name": "Voodoo Jumper",
    "operator": "Schäfer",
    "zone": "Fahrgeschäfte",
    "manufacturer": "Fabbri",
    "rideIndexUrl": "https://ride-index.de/",
    "imageUrl": "https://kermisplanner.nl/uploads/attractions/attraction-voodoo-jumper/1677535526_f83ed6bcac2f853024aa.jpg",
    "imageCredit": "Kermisplanner · Voodoo Jumper Schäfer",
    "imageSourceUrl": "https://kermisplanner.nl/",
    "type": "Fabbri Smashing Jump",
    "description": "Auf der magischen Voodoo-Scheibe wechseln Hüpfen, Drehen und spektakuläre Lichteffekte.",
    "new2027": false
  },
  {
    "id": "wellenflug",
    "name": "Der Wellenflug",
    "operator": "Hanstein",
    "zone": "Fahrgeschäfte",
    "imageUrl": "https://www.hamburg.de/resource/image/336292/landscape_ratio16x9/1240/697/f1ecf0179510e5a588fba6c468643d9a/B42034B55F07258288D6BE3EDB38EF65/wellenflug.webp",
    "imageCredit": "Hamburger DOM · Wellenflug Hanstein",
    "imageSourceUrl": "https://www.hamburg.de/freizeit/dom/attraktionen",
    "type": "Wellenflieger",
    "description": "Kettenkarussell mit klassischer Malerei: Die Sitze schwingen in Wellenbewegungen über den Buden.",
    "new2027": false
  },
  {
    "id": "viva-mexico",
    "name": "Viva Mexico",
    "operator": "Nülken",
    "zone": "Fahrgeschäfte",
    "imageUrl": "https://images.squarespace-cdn.com/content/v1/695f98d9e4073138b7ea2e10/db020b29-fe9d-4c59-adaf-871f9cc8a36a/18c.JPG",
    "imageCredit": "Parkwelt · Viva Mexico Nülken",
    "imageSourceUrl": "https://www.parkwelt.info/volksfestabc/miazn4pixand4c0l95wuxgtixi6nmb",
    "type": "Familien-Rundfahrgeschäft",
    "description": "Mexiko-Theming, bunte Farben und schwungvolle Fahrbewegungen mit Musik.",
    "new2027": false
  },
  {
    "id": "love-dream",
    "name": "Love Dream",
    "operator": "Päprer",
    "zone": "Fahrgeschäfte",
    "imageUrl": "https://images.deltaradio.de/files/media/image/file/HamburgerDom_LoveDream_16_9.jpg?crop=1080%2C1080%2Ccenter%2Cmiddle&rect=center%2Cmiddle%2C1080%2C1080",
    "imageCredit": "delta radio · Love Dream Päprer",
    "imageSourceUrl": "https://www.deltaradio.de/dom-pakete-gewinnen-teilnahmebedingungen",
    "type": "Musik-Express",
    "description": "Retrobeleuchtung, Musik und flotte Kurven machen den Love Dream zum leuchtenden Nostalgie-Erlebnis.",
    "new2027": false
  },
  {
    "id": "action",
    "name": "Action",
    "operator": "Ohlrogge",
    "zone": "Fahrgeschäfte",
    "imageUrl": "https://image.jimcdn.com/app/cms/image/transf/dimension%3D4096x4096%3Aformat%3Djpg/path/s9cf412826dcbbab5/image/ica19f7d59587ae12/version/1663162861/image.jpg",
    "imageCredit": "Parkwelt · Action Ohlrogge",
    "imageSourceUrl": "https://www.parkwelt.info/fahrgesch%C3%A4fte-volksfest/action-ohlrogge/",
    "type": "Musik-Express",
    "description": "Der Musik-Express Action von Ohlrogge bringt Berg-und-Tal-Fahrt, schnelle Runden, Musik und leuchtende Showeffekte zusammen.",
    "new2027": false
  },
  {
    "id": "stardust-2",
    "name": "Stardust 2",
    "operator": "Dieckmann",
    "zone": "Autoscooter",
    "imageUrl": "https://www.hamburg.de/resource/image/563992/landscape_ratio16x9/1240/697/5ca7bf5a37eceaae0ef8d81301f49acf/3D57B2890DA561ACC4190F67E7CD0D02/stardust-auto-skooter.jpg",
    "imageCredit": "Hamburger DOM · Stardust Autoscooter",
    "imageSourceUrl": "https://www.hamburg.de/freizeit/dom/attraktionen",
    "type": "Autoscooter",
    "description": "Flotte Crashs unter dem LED-Himmel der Stardust-Skooterhalle – Hamburger DOM-Klassiker.",
    "new2027": false
  },
  {
    "id": "star-club",
    "name": "Super Skooter „Star Club“",
    "operator": "René Rasch",
    "zone": "Autoscooter",
    "imageUrl": "https://kermisplanner.nl/uploads/attractions/attraction-autoscooter-ldquo-super-skooter-rdquo/1681854556_8be63e6d7f156f01548d.jpg",
    "imageCredit": "Kermisplanner · Super Skooter Rasch",
    "imageSourceUrl": "https://kermisplanner.nl/de/attraktion/autoscooter-ldquo-super-skooter-rdquo-9H0wkWa5",
    "imageFallbackUrls": [
      "https://onride.de/onride-upic238293%40640"
    ],
    "type": "Autoscooter",
    "description": "Die beleuchtete Star-Club-Bahn macht aus jeder Runde ein kleines Duell mit Freunden.",
    "new2027": false
  },
  {
    "id": "bumper-1",
    "name": "Bumper 1",
    "operator": "Harder-Mantau",
    "zone": "Autoscooter",
    "manufacturer": "Adesco",
    "rideIndexUrl": "https://ride-index.de/2005/04/05/as-harder/",
    "imageUrl": "https://media.tag24.de/951x634/9/y/9yclysahkocmx7543ehkm55fp6rzmnku.jpg",
    "imageCredit": "TAG24 · Bumper One / DOM Scooter von Harder-Mantau (Sommerdom 2022)",
    "imageSourceUrl": "https://www.tag24.de/anzeige/hamburg-sommerdom-tipp-fahrgeschaefte-jahrmarkt-attraktionen-neuheiten-2552351",
    "imageFallbackUrls": [
      "https://www.hamburg-dom-aktuell.de/wp-content/uploads/2018/04/Bumper-1-Autoscooter.jpg"
    ],
    "type": "2-Säulen-Autoscooter",
    "new2027": false
  },
  {
    "id": "glasirrgarten",
    "name": "Glasirrgarten",
    "operator": "Schau & Horlbeck",
    "zone": "Laufgeschäfte",
    "manufacturer": "Eigenbau Knossalla",
    "year": 1964,
    "rideIndexUrl": "https://ride-index.de/2005/01/06/glasirrgarten/",
    "imageUrl": "https://nordkirmes.net/gallery/raw-image/909-glasirrgarten-schau/",
    "imageCredit": "Nordkirmes · Archivfoto Glasirrgarten Schau/Horlbeck (2009)",
    "imageSourceUrl": "https://nordkirmes.net/gallery/image/909-glasirrgarten-schau/",
    "type": "Glaslabyrinth",
    "description": "Viele Glasscheiben, Reflexionen und überraschende Abzweigungen – hier ist Orientierung gefragt.",
    "new2027": false
  },
  {
    "id": "der-grosse-irrgarten",
    "name": "Der große Irrgarten",
    "operator": "René Rasch",
    "zone": "Laufgeschäfte",
    "imageUrl": "https://www.kirmesecke.de/Bilder/poi/678/der-grosse-irrgarten-oktoberfest-2023.jpg",
    "imageCredit": "Kirmesecke / Ummet-Eck · Der große Irrgarten Rasch",
    "imageSourceUrl": "https://www.kirmesecke.de/regionen/101517-Der-grosse-Irrgarten-Rasch-/",
    "imageFallbackUrls": [],
    "type": "Irrgarten",
    "description": "Im beleuchteten Irrgarten führen Verzweigungen und optische Ablenkungen durch ein echtes DOM-Labyrinth.",
    "new2027": false
  },
  {
    "id": "fuzzys-lachsaloon",
    "name": "Fuzzy’s Lachsaloon",
    "operator": "H. Heitkamp",
    "zone": "Laufgeschäfte",
    "manufacturer": "Ride-Technic (CZ)",
    "year": 2014,
    "dimensions": "26 × 10,5 × 15 m",
    "rideIndexUrl": "https://ride-index.de/2015/03/30/fuzzys-lach-saloon/",
    "imageUrl": "https://nordkirmes.net/media/285-124-hamburger-fr%C3%BChjahrsdom-2019-jpg/",
    "imageCredit": "Nordkirmes · Fuzzy’s Lachsaloon (gleiche Anlage, Aufnahme vor Betreiberwechsel 2026)",
    "imageSourceUrl": "https://nordkirmes.net/article/155-hamburger-winterdom-2023-fuzzys-lachsaloon/",
    "type": "Wildwest-Laufgeschäft",
    "description": "Saloon-Fassade, Western-Gags und zahlreiche Hindernisse machen diesen Spaß-Parcours zu einem echten Hingucker.",
    "new2027": false
  },
  {
    "id": "happy-family",
    "name": "Happy Family",
    "operator": "Heine",
    "zone": "Laufgeschäfte",
    "manufacturer": "Barbisan",
    "year": 1999,
    "dimensions": "24 × 8,5 × 13 m",
    "imageUrl": "https://image.jimcdn.com/app/cms/image/transf/dimension%3D2048x2048%3Aformat%3Djpg/path/s9cf412826dcbbab5/image/i9c5a3adbfc940514/version/1600003350/image.jpg",
    "imageCredit": "PARKWELT.INFO · Happy Family Karlheinz Heine",
    "imageSourceUrl": "https://www.parkwelt.info/fahrgesch%C3%A4fte/happy-family/",
    "type": "Familien-Laufgeschäft",
    "description": "Das bunte Funhouse schickt die ganze Familie über mehrere Etagen voller Hindernisse und Rutschen.",
    "new2027": false
  },
  {
    "id": "car-wash",
    "name": "Car Wash",
    "operator": "J. Horlbeck",
    "zone": "Laufgeschäfte",
    "imageUrl": "https://www.hamburg.de/resource/image/336274/landscape_ratio16x9/1240/697/911b329c8d79f1d5bc744fd110d21b58/7F11E95BCDE3FD2878A99392E4E28CA8/car-wash.webp",
    "imageCredit": "Hamburger DOM · Car Wash Horlbeck",
    "imageSourceUrl": "https://www.hamburg.de/freizeit/dom/attraktionen/",
    "imageFallbackUrls": [],
    "type": "Laufgeschäft",
    "description": "Ab durch die Waschanlage! Schaum, schräge Effekte und überraschende Hindernisse warten auf dem Parcours.",
    "new2027": false
  },
  {
    "id": "funky",
    "name": "Funky – die total verrückte Welt",
    "operator": "Boettger",
    "zone": "Laufgeschäfte",
    "description": "Als Premiere gemeldete Erlebnisattraktion. Die endgültige Ausführung ist noch nicht bestätigt.",
    "new2027": true
  },
  {
    "id": "rotor",
    "name": "Rotor",
    "operator": "Pluschies",
    "zone": "Fahrgeschäfte",
    "imageUrl": "https://www.hamburg.de/resource/image/337160/landscape_ratio16x9/1240/697/46d8c9ee5143baadbe333adb0d03346d/6F37984A8E18DBC1885BBDB627EB9207/rotor.webp",
    "imageCredit": "Hamburger DOM · Original Rotor Pluschies",
    "imageSourceUrl": "https://www.hamburg.de/freizeit/dom/attraktionen",
    "type": "Rotor / Fliehkraftgeschäft",
    "description": "Die Trommel dreht immer schneller, bis die Fliehkraft die Besucher an der Wand hält – ein Physik-Klassiker.",
    "new2027": false
  },
  {
    "id": "halloween",
    "name": "Halloween",
    "operator": "R. Rasch",
    "zone": "Geisterbahnen",
    "manufacturer": "Ride Technic (CZ)",
    "year": 2025,
    "capacity": "24 Personen · 12 Gondeln",
    "dimensions": "36 × 15 m · 3 Etagen",
    "rideIndexUrl": "https://ride-index.de/2025/07/27/halloween-rasch-2/",
    "imageUrl": "https://nordkirmes.net/gallery/raw-image/650-halloween-rasch/",
    "imageCredit": "Nordkirmes · Halloween Rasch (neue Dreietagen-Anlage)",
    "imageSourceUrl": "https://nordkirmes.net/gallery/image/650-halloween-rasch/",
    "type": "Geisterbahn",
    "description": "Die riesige Halloween-Fassade mit Kürbissen, Fledermäusen und Gruselgestalten stimmt auf die Geisterfahrt ein.",
    "new2027": false
  },
  {
    "id": "doom",
    "name": "Doom",
    "operator": "Schneider & Nülken",
    "zone": "Geisterbahnen",
    "imageUrl": "https://www.hamburg.de/resource/image/1042500/landscape_ratio16x9/1240/697/13535ca0496bb54245a231783aeffa77/D744CB59B93C5AAD0104246BB2EC98DE/doom-dark-ride.webp",
    "imageCredit": "Hamburger DOM · Doom Dark Ride Schneider/Nülken",
    "imageSourceUrl": "https://www.hamburg.de/freizeit/dom/attraktionen",
    "type": "Dark Ride / Geisterbahn",
    "description": "Dunkle Kulissen, Spezialeffekte und unerwartete Begegnungen machen diese Fahrt zu einem Gruselabenteuer.",
    "new2027": false
  },
  {
    "id": "highway-rally-no-2",
    "name": "Highway Rally No. 2",
    "operator": "Harder-Sluppke GbR",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "super-8",
    "name": "Super 8",
    "operator": "G. Mantau",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "rund-um-hamburg",
    "name": "Rund um Hamburg",
    "operator": "Sluppke",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "moglis-traumfahrt",
    "name": "Moglis Traumfahrt",
    "operator": "D. Mantau",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "world-of-fantasy",
    "name": "World of Fantasy",
    "operator": "Greger",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "kindersportkarussell",
    "name": "Kindersportkarussell",
    "operator": "Dieckmann jun.",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "nostalgie-kinderkarussell",
    "name": "Nostalgie Kinderkarussell",
    "operator": "Dieckmann",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "1001-nacht",
    "name": "1001 Nacht",
    "operator": "Bade",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "kinderparadies",
    "name": "Kinderparadies",
    "operator": "Scholle",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "ottifanten-flieger",
    "name": "Ottifanten Flieger",
    "operator": "Nülken",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "mini-skooter",
    "name": "Der Mini Skooter",
    "operator": "Boettger",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "auto-corso",
    "name": "Auto Corso",
    "operator": "Uhse",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "kaeptn-jimmy",
    "name": "Käpt’n Jimmy",
    "operator": "O. Ahrend",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "airport",
    "name": "Airport",
    "operator": "Thor-Straten-Wolf",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "zirkus-flieger",
    "name": "Zirkus Flieger",
    "operator": "Nitzsche",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "hanse-train",
    "name": "Hanse Train",
    "operator": "Hemberger",
    "zone": "Kinder & Familie",
    "new2027": false
  },
  {
    "id": "mini-express",
    "name": "Mini Express",
    "operator": "Müller-Wenig",
    "zone": "Kinder & Familie",
    "new2027": false
  }
];
  const typefaces=["Bungee","Bangers","Pirata One","Berkshire Swash","Trade Winds","Limelight","Baloo 2","Orbitron","Audiowide","Black Ops One","Rye","Metal Mania","Rubik Glitch","Staatliches","Wallpoet","Chango","Faster One","Cormorant Garamond","Graduate","Fascinate Inline","Bebas Neue","Monoton","Diplomata SC","Barlow Condensed","Poiret One","Cinzel Decorative","Ewert","Josefin Sans","Bungee Shade","Zen Tokyo Zoo","Stardos Stencil","Creepster","Grenze Gotisch","Patua One","Special Elite","DM Serif Display","Abril Fatface","Cormorant Unicase","Inter","Cinzel","Almendra Display","Nosifer","Bangers","Staatliches","Limelight","Trade Winds","Audiowide","Bungee","Josefin Sans","Bebas Neue"];
  const worlds={},fonts={},aliases={},rideConfig={};
  const rides=rawRides.map((raw,i)=>{
    const id=prefix+raw.id;
    const ride={...raw,id,operatorFull:raw.operator,priceEuro:null,lineupStatus:"provisional",lineupCredit,technicalSourceUrl:raw.technicalSourceUrl||raw.rideIndexUrl||""};
    worlds[id]={label:(ride.name+" · "+ride.operator).toUpperCase(),line:ride.description||"Vorläufig gemeldet für den Hamburger Frühlingsdom 2027.",artUrl:ride.imageUrl||"",imageCredit:ride.imageCredit||"",imageSourceUrl:ride.imageSourceUrl||""};
    fonts[id]={fontFamily:"'"+typefaces[i]+"',sans-serif",theme:id};
    aliases[ride.name.toLowerCase()]=id;
    rideConfig[id]={singleRider:false};
    return ride;
  });
  window.NAEHEN_HAMBURG_FRUEHLINGSDOM_2027={
    park:{
      slug,kind:"fair",name:"Hamburger Frühlingsdom 2027",
      location:"Hamburg · Heiligengeistfeld · 19.03.–18.04.2027",
      startDate:"2027-03-19",endDate:"2027-04-18",
      officialUrl:"https://www.hamburg.de/freizeit/dom/",dateSourceUrl:official,lineupCredit,
      liveDataUrl:null,liveWaits:false,supportsPostedWait:false,manualFairPricePerRide:true,sortMode:"configured",
      fairZones:["Achterbahnen","Wasserbahn","Fahrgeschäfte","Autoscooter","Laufgeschäfte","Geisterbahnen","Kinder & Familie"],
      receiptTitle:"HAMBURGER FRÜHLINGSDOM 2027",receiptLocation:"HAMBURG · HEILIGENGEISTFELD",
      cardImage:"https://hamburgtourist.info/wp-content/uploads/DOM-fruehling-007-1024x683.webp",
      heroImage:"https://hamburgtourist.info/wp-content/uploads/DOM-fruehling-007-1024x683.webp",
      cardImageCredit:"Hamburg Tourist Info · Frühlingsdom (Archivbild)",
      cardImageSourceUrl:"https://hamburgtourist.info/veranstaltungen/fruehlingsdom-hamburg/",
      cardImageFallback:"./assets/park-picker-bg.webp",
      heroImageFallbackUrls:["./assets/park-picker-bg.webp"],
      cardCopy:"19. März – 18. April · 50 gemeldete Attraktionen · 4 angekündigte Premieren",
      noLiveLabel:"FRÜHLINGSDOM · VORLÄUFIGE BESCHICKUNG",
      noLiveMessage:"Fahrten direkt mit tatsächlich gezahltem Preis eintragen. Keine veröffentlichten Live-Wartezeiten.",
      noLiveAlarmMessage:"Für den Frühlingsdom gibt es keine Live-Wartezeit-Alarme.",
      disclaimer:"Unabhängige Fan-App. Termin offiziell bestätigt; Beschickung vorläufig laut Jahrmarkt Nord (23.12.2026), einschließlich 4 angekündigter Premieren. Änderungen möglich. Noch kein aktueller Lageplan. Bilder zeigen die jeweilige Anlage, soweit verfügbar. Fahrpreise werden manuell pro Fahrt erfasst."
    },
    rides,worlds,fonts,aliases,rideConfig,exclusions:{ids:[],namePatterns:[]}
  };
})();
