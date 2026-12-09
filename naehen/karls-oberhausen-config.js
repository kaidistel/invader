(() => {
  "use strict";

  const officialUrl = "https://karls.de/oberhausen/";
  const priceSourceUrl = "https://s3.eu-central-1.amazonaws.com/redaktion.karls/downloads/ee7dc3fc-e1bc-11f1-b6fc-52544d1a2c37/2027_winter_tk_jk_flyer_obh.pdf";
  const mapUrl = "https://s3.eu-central-1.amazonaws.com/redaktion.karls/downloads/703422aa-e722-11f1-91f1-52544d1a2c37/obh_dorfkarten_dinlang_8seitig_zickzack.pdf";
  const tokenUrl = "https://karls.de/erlebnistaler/";
  const hero = "https://s3.eu-central-1.amazonaws.com/redaktion.karls/bilder/cb464168-8bf7-11f1-bfac-52544d1a2c37/eingang_oberhausen.jpg";
  // Main attractions from the official price sheet; additional rides from the
  // village map. A null price deliberately means unknown, not free.
  const data = [
    ["erdbeer-raupenbahn", "Erdbeer-Raupenbahn", "Achterbahn", 4, "erdbeer-raupenbahn", "https://s3.eu-central-1.amazonaws.com/redaktion.karls/bilder/45e50a6e-875a-11f1-9bd2-52544d1a2c37/raupenbahn_oberhausen.jpg", "Draußen", "Familienachterbahn mit einer Raupe als Zug."],
    ["erdbeer-doener", "Erdbeer-Döner", "Überschlag-Karussell", 5, "erdbeer-doener", "https://s3.eu-central-1.amazonaws.com/redaktion.karls/bilder/dbad0864-8758-11f1-8ce4-52544d1a2c37/erdbeer_doener_fahrgeschaeft_oberhausen.jpg", "Überdacht", "Ein Karussell, bei dem sich die Sitze überschlagen können."],
    ["treggerbahn", "Treggerbahn", "Traktorfahrt", 4, "treggerbahn", "", "Draußen", "Eine Runde auf dem Traktor."],
    ["lpg-rote-ruebe", "LPG Feldbahn Rote Rübe", "Parkbahn", 4, "lpg-rote-ruebe", "", "Draußen", "Mit der Feldbahn durch das Erlebnis-Dorf."],
    ["quatsch-mit-sosse", "Quatsch mit Soße", "Familienfahrt", 3.5, "quatsch-mit-sosse-curryversum", "https://s3.eu-central-1.amazonaws.com/redaktion.karls/bilder/7417d13c-85c0-11f1-8456-52544d1a2c37/quatsch_mit_sosse_curryversum_2.jpg", "Curryversum", "Familienfahrt in der Currywurst-Themenwelt."],
    ["erdbeertraum", "Erdbeertraum", "Indoor-Karussell", 3, "erdbeertraum", "https://s3.eu-central-1.amazonaws.com/redaktion.karls/bilder/ecdb12b0-85bf-11f1-9f50-52544d1a2c37/erdbeertraum_fahrgeschaeft_oh_2.jpg", "Drinnen", "Eine Karussellrunde in Erdbeer-Gondeln."],
    ["stabmixer", "Stabmixer", "Freifallturm", 3, "stabmixer", "https://s3.eu-central-1.amazonaws.com/redaktion.karls/bilder/c7248758-875a-11f1-8521-52544d1a2c37/stabmixer_freifallturm_oberhausen.jpg", "Drinnen", "Ein kleiner Freifallturm mitten im Erlebnis-Dorf."],
    ["angsthasen-dachboden", "Angsthasen-Dachboden", "Grusel-Walkthrough", 3, "", "", "Drinnen", "Ein Gruselrundgang für Familien."],
    ["karlchens-kutterfahrt", "Karlchens Kutterfahrt", "Bootsattraktion", null, "", "", "Draußen", "Bootsattraktion laut offiziellem Dorfplan."],
    ["knollis-maisexpress", "Knollis Maisexpress", "Kinderbahn", null, "", "", "Draußen", "Eine Kinderbahn in der Mais-Ecke."],
    ["karussell-fuer-alle", "Karussell für ALLE", "Karussell", null, "", "", "Draußen", "Das Karussell steht laut Dorfplan nahe dem Wasserspielplatz."],
    ["go-karts", "Go-Karts", "Mini-Go-Karts", null, "mini-go-kart", "", "Draußen", "Erlebnistaler: 1 € pro Taler. Tarif am Gerät prüfen."],
    ["bumper-cars", "Bumper-Cars", "Autoscooter", null, "", "https://blog.karls.de/wp-content/uploads/2026/07/eroeffnung-oh-18-1024x768.jpg", "Drinnen", "Erlebnistaler: 1 € pro Taler. Tarif am Gerät prüfen."],
    ["mini-bagger", "Mini-Bagger", "Mitmach-Attraktion", null, "", "", "Draußen", "Erlebnistaler: 1 € pro Taler. Tarif am Gerät prüfen."]
  ];
  // Local illustrations also cover cases where a remote photo cannot load.
  const fallbackArt = id => "./assets/karls-obh-" + id + ".svg";
  const openingBlog = "https://blog.karls.de/karls-erlebnis-dorf-oberhausen-ist-eroeffnet/";
  const park = {
    slug:"karls-oberhausen",
    kind:"park",
    name:"Karls Erlebnis-Dorf Oberhausen",
    location:"Oberhausen · Nordrhein-Westfalen",
    liveDataUrl:null,
    liveWaits:false,
    supportsPostedWait:false,
    perRidePricing:true,
    priceSourceUrl,
    cardImage:hero,
    cardImageFallback:"./assets/park-picker-bg.webp",
    cardCopy:"Eintritt frei. Erdbeer-Raupenbahn, Erdbeer-Döner und mehr mit Einzelfahrpreisen.",
    disclaimer:"Eintritt frei · bargeldlos · Tageskarte in der Karls-App ab 11 €, vor Ort 18 €. Keine Live-Wartezeiten. Preise laut Karls; Änderungen vor Ort möglich. Fotos: © Karls. Illustrationen: NÄHEN."
  };
  const tokenRides = new Set(["go-karts","bumper-cars","mini-bagger"]);
  const rides = data.map(([id,name,type,priceEuro,,,zone]) => ({
    id:"karls-obh-"+id, name, type, priceEuro, zone,
    imageFallbackUrls:[fallbackArt(id)],
    priceNote:tokenRides.has(id) ? "Erlebnistaler · vor Ort prüfen" : ""
  }));
  const worlds = Object.fromEntries(data.map(([id,name,type,price,path,image,zone,line]) => [
    "karls-obh-"+id, {
      label:"KARLS · "+type.toUpperCase(),
      line:line + (image ? "" : " · Illustration"),
      officialUrl:path ? "https://karls.de/erlebnisse/"+path+"/" :
        id === "angsthasen-dachboden" ? priceSourceUrl : tokenRides.has(id) ? tokenUrl : mapUrl,
      artUrl:image || fallbackArt(id),
      imageSourceUrl:image ? (id === "bumper-cars" ? openingBlog : "https://karls.de/erlebnisse/"+path+"/") : "",
      imageCredit:image ? "Karls" : "",
      tone:"berry"
    }
  ]));
  const fonts = Object.fromEntries(rides.map(({id,type}) => [
    id, {
      fontFamily: /Achterbahn|Freifall|Überschlag/.test(type)
        ? "'Barlow Condensed', 'Arial Narrow', sans-serif" : "'Chela One', system-ui, sans-serif",
      theme: /Parkbahn|Traktorfahrt/.test(type) ? "karls-hof" : "karls-erdbeerrot"
    }
  ]));
  const aliases = Object.fromEntries(rides.map(({id,name}) => [name.toLowerCase(),id]));
  aliases["lpg rote rübe"] = "karls-obh-lpg-rote-ruebe";
  window.NAEHEN_KARLS_OBERHAUSEN = {
    park, rides, worlds, fonts, aliases, officialUrl, mapUrl,
    rideConfig:{}, exclusions:{ids:[],namePatterns:[]}
  };
})();
