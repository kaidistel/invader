(() => {
  const base = "https://hydeparkwinterwonderland.com";
  const terms = base + "/terms-and-conditions/";
  const imageCredit = "Hyde Park Winter Wonderland";
  // Snapshot of the organizer’s public tariffs. These are never copied into ride logs.
  const official = [
    {"id":"munich-looping","name":"Munich Looping (Olympia Looping)","type":"Fünffach-Looping-Achterbahn","zone":"Thrillville","sourceUrl":"https://hydeparkwinterwonderland.com/ride/munich-looping/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/07/26165203/Munich-Looping-LR1-1200x800.jpeg","credit":"Hyde Park Winter Wonderland","font":"Impact","standardGbp":[12.0,12.0],"tariffs":[["Ride Admission · Standard",12.0,12.5],["Ride Admission · Fast-track",15.0,15.0]],"inversions":5,"minHeightCm":140,"maxHeightCm":195,"minAgeYears":8,"heightRule":"You must be at least 1.4m tall to ride. Maximum height is 1.95m.","ageRule":"You must be at least 8 years old to ride."},
    {"id":"wilde-maus-xxl","name":"Wilde Maus XXL Coaster","type":"Wilde Maus","zone":"Bavarian Village","sourceUrl":"https://hydeparkwinterwonderland.com/ride/wilde-maus-xxl/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/07/26165156/Wilde-Maus-LR1-2396x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Georgia","standardGbp":[9.9,9.9],"tariffs":[["Adult · Standard",9.9,10.5],["Adult · Fast-track",13.0,13.0],["Child · Standard",7.7,8.0],["Child · Fast-track",11.0,11.0]],"heightRule":"You must be at least 1.1m tall to ride. Children under 1.4m tall must be accompanied by an adult.","ageRule":"You must be at least 6 years old to ride. Children aged 6-8 years old must be accompanied by an adult."},
    {"id":"ice-mountain","name":"Ice Mountain","type":"Indoor-Achterbahn","zone":"Arctic Circle","sourceUrl":"https://hydeparkwinterwonderland.com/ride/ice-mountain/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/07/26165206/Ice-Mountain-LR4-1067x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Trebuchet MS","standardGbp":[7.7,7.7],"tariffs":[["Adult · Standard",7.7,8.5],["Adult · Fast-track",11.0,11.5],["Child · Standard",5.5,6.5],["Child · Fast-track",8.8,9.5]],"heightRule":"You must be at least 1.2m tall to ride. Children under 1.4m tall must be accompanied by an adult.","ageRule":"No age restrictions."},
    {"id":"euro-coaster","name":"Euro Coaster","type":"Hängeachterbahn","zone":"Thrillville","sourceUrl":"https://hydeparkwinterwonderland.com/ride/euro-coaster/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/07/26165205/Eurocoaster-LR1-2397x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Arial Black","standardGbp":[7.5,7.5],"tariffs":[["Adult",7.5,7.5],["Child",5.5,6.0]],"heightRule":"You must be at least 1.5m to ride.","ageRule":"Children aged 6–7 must be accompanied by an adult. Children aged 8 and above may ride unaccompanied. This ride is not suitable for children under 6 years of age."},
    {"id":"the-time-machine","name":"The Time Machine","type":"Achterbahn","zone":"Santa Land","sourceUrl":"https://hydeparkwinterwonderland.com/ride/the-time-machine/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/08/26165133/time-machine-lr3-2400x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Tahoma","standardGbp":[7.5,7.5],"tariffs":[["Adult",7.5,7.5],["Child",5.5,6.0]],"heightRule":"You must be at least 1.2m tall to ride. Children under 1.4m tall must be accompanied by an adult.","ageRule":"No age restrictions."},
    {"id":"spinning-racer","name":"Spinning Racer","type":"Spinning Coaster","zone":"Bavarian Village","sourceUrl":"https://hydeparkwinterwonderland.com/ride/spinning-racer/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2026/10/26095814/WhatsApp-Image-2026-10-20-at-12.23.20.jpeg","credit":"Hyde Park Winter Wonderland","font":"Courier New","standardGbp":[8.0,8.0],"tariffs":[["Adult",8.0,8.5],["Child",6.0,6.5]],"heightRule":"You must be at least 1.2m tall to ride. Children under 1.4m tall must be accompanied by an adult.","ageRule":"No age restrictions."},
    {"id":"aeronaut-starflyer","name":"Aeronaut Starflyer","type":"Kettenflieger","zone":"Thrillville","sourceUrl":"https://hydeparkwinterwonderland.com/ride/aeronaut-starflyer/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/07/26165210/Aeronaut-Starflyer-LR3-2400x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Verdana","standardGbp":[8.8,8.8],"tariffs":[["Ride Admission · Standard",8.8,9.0],["Ride Admission · Fast-track",12.1,12.5]],"heightRule":"You must be at least 1.2m tall to ride. Children under 1.3m tall must be accompanied by an adult.","ageRule":"No age restrictions."},
    {"id":"airborne","name":"Airborne","type":"Propeller","zone":"Thrillville","sourceUrl":"https://hydeparkwinterwonderland.com/ride/airborne/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/08/26165127/airborne-lr2-2400x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Garamond","standardGbp":[8.8,8.8],"tariffs":[["Ride Admission",8.8,9.0],["Admission - Fast-track",12.1,12.5]],"heightRule":"You must be at least 1.4m tall to ride.","ageRule":"No age restrictions."},
    {"id":"blizzard","name":"Blizzard","type":"Propeller","zone":"Thrillville","sourceUrl":"https://hydeparkwinterwonderland.com/ride/blizzard/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/08/26165142/blizzard-lr1-2400x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Franklin Gothic Medium","standardGbp":[9.9,9.9],"tariffs":[["Ride Admission · Standard",9.9,10.0],["Ride Admission · Fast-track",13.2,13.5]],"heightRule":"You must be at least 1.4m tall to ride.","ageRule":"No age restrictions."},
    {"id":"the-hangover","name":"The Hangover","type":"Freifallturm","zone":"Thrillville","sourceUrl":"https://hydeparkwinterwonderland.com/ride/the-hangover/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/08/26165159/Hangover-LR5-2400x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Palatino","standardGbp":[9.5,9.5],"tariffs":[["Ride Admission",9.5,9.5],["Admission - Fast-track",13.0,13.0]],"heightRule":"You must be at least 1.4m tall to ride.","ageRule":"No age restrictions.","height":"85 m","towerHeightM":85},
    {"id":"the-xxl","name":"The XXL","type":"Schaukel","zone":"Thrillville","sourceUrl":"https://hydeparkwinterwonderland.com/ride/the-xxl/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/08/26165138/xxl-lr5-2399x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Century Gothic","standardGbp":[8.5,8.5],"tariffs":[["Ride Admission",8.5,8.5],["Admission - Fast-track",12.0,12.0]],"heightRule":"You must be at least 1.4m tall to ride.","ageRule":"No age restrictions."},
    {"id":"the-giant-wheel","name":"The Giant Wheel","type":"Riesenrad","zone":"Thrillville","sourceUrl":"https://hydeparkwinterwonderland.com/attraction/the-giant-wheel/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/07/26165222/Winter-Wonderland_21st-December-2022_Joshua-Atkins-212-2399x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Baskerville","standardGbp":[8.8,12.1],"tariffs":[["Adult/Teen · Off-Peak",8.8,9.8],["Adult/Teen · Standard",9.9,10.9],["Adult/Teen · Peak",12.1,13.1],["Adult/Teen - Fast-track Upgrade",5.5,5.5],["Child · Off-Peak",6.6,7.6],["Child · Standard",7.7,8.7],["Child · Peak",9.9,10.9],["Child - Fast-track Upgrade",3.3,3.3],["Family · Off-Peak",26.4,30.4],["Family · Standard",30.8,34.8],["Family · Peak",39.6,43.6],["Family - Fast-track Upgrade",13.2,13.2],["Concession · Off-Peak",7.8,8.8],["Concession · Standard",8.9,9.9],["Concession · Peak",11.1,12.1],["Concession - Fast-track Upgrade",4.5,4.5],["Private Pod (per pod, for up to 6 people) · Off-Peak",46.2,50.0],["Private Pod (per pod, for up to 6 people) · Standard",52.8,57.0],["Private Pod (per pod, for up to 6 people) · Peak",61.6,66.0],["Private Pod - Fast-track Upgrade",22.0,22.0]],"heightRule":"No height restrictions.","ageRule":"No age restrictions.","height":"70 m"},
    {"id":"traditional-observation-wheel","name":"Traditional Observation Wheel","type":"Riesenrad","zone":"Skater’s Corner","sourceUrl":"https://hydeparkwinterwonderland.com/ride/traditional-observation-wheel/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2026/11/25163730/IMG_1819-2400x1600.jpg","credit":"Hyde Park Winter Wonderland","font":"Gill Sans","standardGbp":[4.5,4.5],"tariffs":[["Ride Admission",4.5,5.0]],"heightRule":"You must be at least 1.2m to ride.","ageRule":"No age restrictions."},
    {"id":"snow-jet","name":"Snow Jet","type":"Rundfahrgeschäft","zone":"Arctic Circle","sourceUrl":"https://hydeparkwinterwonderland.com/ride/snow-jet/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/08/26165126/snow-jet-lr2-2399x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Copperplate","standardGbp":[6.5,6.5],"tariffs":[["Adult",6.5,6.5],["Child",5.5,6.0]],"heightRule":"Children under 1.25m tall must be accompanied by an adult.","ageRule":"You must be at least 4 years old to ride."},
    {"id":"traditional-wave-swinger","name":"Traditional Wave Swinger","type":"Kettenkarussell","zone":"Show Town","sourceUrl":"https://hydeparkwinterwonderland.com/ride/traditional-wave-swinger/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/08/26165149/tws-lr-1-2397x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Futura","standardGbp":[5.5,5.5],"tariffs":[["Adult",5.5,5.5],["Child",4.5,4.5]],"heightRule":"You must be at least 1.05m to ride. Children under 1.2m must be accompanied by an adult.","ageRule":"No age restrictions."},
    {"id":"haunted-mansion","name":"Haunted Mansion","type":"Geisterbahn","zone":"Thrillville","sourceUrl":"https://hydeparkwinterwonderland.com/ride/haunted-mansion/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/08/26165146/haunted-mansion-lr2-2400x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Brush Script MT","standardGbp":[7.5,7.5],"tariffs":[["Adult",7.5,7.5],["Child",5.5,6.0]],"heightRule":"You must be at least 1m tall to ride.","ageRule":"No age restrictions."},
    {"id":"apres-ski-party-funhouse","name":"Après-Ski Party Funhouse","type":"Laufgeschäft","zone":"Arctic Circle","sourceUrl":"https://hydeparkwinterwonderland.com/ride/apres-ski-party-funhouse/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/08/26165156/Apres-ski-party-LR3-2400x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Optima","standardGbp":[5.5,5.5],"tariffs":[["Ride Admission",5.5,6.0]],"heightRule":"You must be at least 1m tall to ride.","ageRule":"Children must be over 4 years old to ride. Children under 6 years must be accompanied by an adult aged 18 or over."},
    {"id":"lunarix","name":"Lunarix","type":"Überkopf-Fahrgeschäft","zone":"Arctic Circle","sourceUrl":"https://hydeparkwinterwonderland.com/ride/lunarix/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2026/11/30140040/Winter-Wonderland_2026_21-November_Justine-Trickett-8842-1067x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Rockwell","standardGbp":[7.0,7.0],"tariffs":[["Ride Admission",7.0,7.0]],"heightRule":"You must be at least 1.4m tall to ride.","ageRule":"No age restrictions."},
    {"id":"real-ice-slide","name":"Real Ice Slide","type":"Eisrutsche","zone":"Arctic Circle","sourceUrl":"https://hydeparkwinterwonderland.com/attraction/real-ice-slide/","imageUrl":"https://winterwonderland.b-cdn.net/wp-content/uploads/2025/08/27104409/Winter-Wonderland_2026_26-November_Joshua-Atkins-4976-2400x1600.jpeg","credit":"Hyde Park Winter Wonderland","font":"Candara","standardGbp":[5.5,5.5],"tariffs":[["Ride Admission",5.5,6.5]],"heightRule":"You must be 90cm+ to go on this ride.","ageRule":"Ages 3-12 must be accompanied by a responsible adult aged 18+."}
  ];
  const santaLand = [
    ["Autodrome Bumper Cars","Autoscooter"],
    ["Carousel","Karussell"],
    ["Dragon’s Nest","Familienfahrgeschäft"],
    ["Flying Circus Balloons","Familienfahrgeschäft"],
    ["London Car Ride","Kinderfahrgeschäft"],
    ["Cups and Saucers","Tassenkarussell"],
    ["Race o Rama","Kinderfahrgeschäft"],
    ["Racing Coaster","Familienachterbahn"],
    ["Reindeer Ride","Familienfahrgeschäft"],
    ["Santa’s Runaway Train","Familienachterbahn"],
    ["Santa Land Express Train","Kinderbahn"],
    ["Scenic Railway","Familienfahrgeschäft"],
    ["Santa’s Train Ride","Kinderbahn"],
    ["Winter Spinner","Familienfahrgeschäft"],
    ["Flying Jumbos","Familienkarussell"]
  ];
  const announcedWithExplorer = {
    id:"pirate-ship",name:"Pirate Ship",type:"Schiffschaukel",zone:"Bereich offen",
    sourceUrl:base+"/package/explorer-pass/",font:"Century Gothic"
  };
  const lineup = official.concat([announcedWithExplorer],santaLand.map(([name,type], i) => ({
    id: name.toLowerCase().replace(/’/g, "").replace(/[^a-z0-9]+/g, "-"),
    name,type,zone:"Santa Land",sourceUrl:terms,
    font:["Georgia","Optima","Trebuchet MS","Tahoma","Gill Sans","Verdana","Candara"][i % 7]
  })));
  const worlds={},fonts={},aliases={},rideConfig={};
  const rides=lineup.map(({id: key, font, ...ride})=>{
    const id="london-ww26-"+key;
    aliases[ride.name.toLowerCase()]=id;
    worlds[id]={
      label:ride.name.toUpperCase(),line:ride.type+" · "+ride.zone,
      artUrl:ride.imageUrl||"",imageCredit:ride.imageUrl?imageCredit:"",
      imageSourceUrl:ride.imageUrl?ride.sourceUrl:""
    };
    fonts[id]={fontFamily:"'"+font+"', sans-serif",theme:id};
    rideConfig[id]={singleRider:false};
    // Only the regular adult admission, not child fares, pods or Fast Track.
    const dayPrices=(ride.tariffs || []).filter(([label])=>
      /^(Adult(?:\/Teen)?|Ride Admission)(?: · (?:Standard|Off-Peak|Peak))?$/.test(label)
    ).map(([, , day])=>day).filter(Number.isFinite);
    const onDayGbp=dayPrices.length?[Math.min(...dayPrices),Math.max(...dayPrices)]:null;
    return {...ride,id,onDayGbp,priceEuro:null,technicalSourceUrl:ride.sourceUrl};
  });
  aliases["olympia looping"]=aliases["munich looping"]="london-ww26-munich-looping";
  const heroFallback=official.find(ride=>ride.id==="the-giant-wheel").imageUrl;
  const hero="https://www.visitlondon.com/-/media/images/london/visit/whats-on/special-events/winterland/winter-wonderland-wheel-1920-1080.jpg?rev=92e24ea79d7142728d0612ec015b032f";
  window.NAEHEN_LONDON_WINTER_WONDERLAND_2026={
    park:{
      slug:"london-winter-wonderland-2026",kind:"fair",name:"Hyde Park Winter Wonderland 2026/27",
      location:"London · Hyde Park · 19.11.2026–03.01.2027",
      startDate:"2026-11-19",endDate:"2027-01-03",closedDates:["2026-12-25"],timeZone:"Europe/London",
      officialUrl:base+"/",dateSourceUrl:"https://help.hydeparkwinterwonderland.com/hc/en-gb/articles/5821621902493-When-is-Hyde-Park-Winter-Wonderland-open",
      lineupSourceUrl:base+"/rides/",priceSourceUrl:base+"/tickets-guide/",
      officialMapUrl:base+"/map/", ticketUrl:"https://winterwonderland.seetickets.com/",
      officialPassUrl:base+"/packages-passes/",
      publicFairVisitCopy:"19.11.–03.01. · 25.12. geschlossen. Eintritt mit Zeitfenster; je £25 online vorab für Aktivitäten in einer Buchung gibt es einen freien Eintritt. Euro-Richtwerte zum EZB-Kurs vom 18.12.2026.",
      publicFairPricing:true,publicFairPricingBasis:"on-day",currencyRateGbpPerEur:0.83648,currencyRateDate:"18.12.2026",
      currencyRateSourceUrl:"https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-gbp.en.html",
      liveDataUrl:null,liveWaits:false,supportsPostedWait:false,manualFairPricePerRide:true,sortMode:"configured",
      fairZones:["Thrillville","Bavarian Village","Arctic Circle","Santa Land","Skater’s Corner","Show Town","Bereich offen"],
      receiptTitle:"HYDE PARK WINTER WONDERLAND 2026/27",receiptLocation:"LONDON · HYDE PARK",
      cardImage:hero,heroImage:hero,cardImageFallback:heroFallback,heroImageFallbackUrls:[heroFallback],
      cardImageCredit:"Visit London",cardImageSourceUrl:"https://www.visitlondon.com/things-to-do/event/8696953-winter-wonderland-in-hyde-park",
      cardCopy:"35 Attraktionen · Tagespreise in € und £ · offizieller Plan und Tickets",
      noLiveLabel:"LONDON · KEINE LIVE-WARTEZEITEN",
      noLiveMessage:"Eintritt mit Zeitfenster. Ab £25 an Aktivitäten in einer Online-Vorausbuchung gibt es je £25 einen freien Eintritt. Fahrten direkt mit dem tatsächlich gezahlten Eurobetrag eintragen.",
      noLiveAlarmMessage:"Für Winter Wonderland stehen keine Wartezeit-Alarme zur Verfügung.",
      disclaimer:"Unabhängige Fan-App. 19.11.2026–03.01.2027, am 25.12. geschlossen. Öffnungszeiten und Eintrittspreis hängen vom gewählten Zeitfenster ab. Die Auswahl umfasst 19 Attraktionen mit offizieller Einzelpreisliste und 15 im Santa-Land-Pass genannte Fahrgeschäfte plus Pirate Ship ohne bestätigte Einzelpreise. Europreise sind nur Richtwerte (EZB, 18.12.2026); verbindlich ist der Pfundpreis beim Veranstalter. Individuelle Fahrpreise werden nicht vorausgefüllt."
    },
    rides,worlds,fonts,aliases,rideConfig,exclusions:{ids:[],namePatterns:[]}
  };
})();
