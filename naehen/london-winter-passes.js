(() => {
  "use strict";
  const parkSlug = "london-winter-wonderland-2026";
  const ridePrefix = "london-ww26-";
  const purchasePrefix = "wintershow-london-pass-";
  const sourceUrl = "https://hydeparkwinterwonderland.com/packages-passes/";
  const santa = ["autodrome-bumper-cars","carousel","dragons-nest","flying-circus-balloons",
    "london-car-ride","cups-and-saucers","race-o-rama","racing-coaster","reindeer-ride",
    "santas-runaway-train","santa-land-express-train","scenic-railway","santas-train-ride",
    "winter-spinner","flying-jumbos"];
  const offers = [
    {id:"coaster",name:"Coaster Pass",kind:"pass",rides:["euro-coaster","ice-mountain","wilde-maus-xxl","the-time-machine","munich-looping"],copy:"Je eine Fahrt auf fünf Achterbahnen. Fast Track für Ice Mountain, Wilde Maus XXL und Munich Looping."},
    {id:"five-peaks",name:"Five Peaks Ride Pass",kind:"pass",rides:["munich-looping","the-hangover","aeronaut-starflyer","airborne","blizzard"],copy:"Je eine Fahrt auf fünf großen Fahrgeschäften, jeweils mit Fast Track."},
    {id:"explorer",name:"Explorer Pass",kind:"pass",rides:["real-ice-slide","haunted-mansion","snow-jet","apres-ski-party-funhouse","pirate-ship"],copy:"Je einmal Eisrutsche, Haunted Mansion, Snow Jet, Après-Ski-Funhouse und Pirate Ship."},
    {id:"santa-unlimited",name:"Santa Land Unlimited Ride Pass",kind:"unlimited",rides:santa,copy:"Beliebig oft auf ausgewählten Santa-Land-Fahrgeschäften. The Time Machine ist nicht dabei."},
    {id:"arctic",name:"Arctic Adventure Package",kind:"pass",rides:["real-ice-slide"],credit:true,copy:"Eislaufbahn, Magical Ice Kingdom, Real Ice Slide und £20 Fahr- und Spielguthaben."},
    {id:"festive",name:"Festive Favourites Package",kind:"pass",rides:["real-ice-slide","the-giant-wheel"],credit:true,copy:"Bar Ice, Real Ice Slide, Giant Wheel mit Fast Track und £20 Fahr- und Spielguthaben."},
    {id:"show-town",name:"Show Town Spectacular Package",kind:"pass",rides:["the-giant-wheel"],credit:true,copy:"Gandeys K-Pop Dragon Circus, Giant Wheel mit Fast Track und £20 Fahr- und Spielguthaben."},
    {id:"santa-package",name:"Santa Land Package",kind:"unlimited",rides:santa,copy:"Ausgewählte Santa-Land-Fahrgeschäfte unbegrenzt plus Essen im Jingle Bell Bistro. The Time Machine ist nicht dabei."},
    ...[20,30,50].map(gbp=>({id:"credit-"+gbp,name:"Ride & Game Credit (£"+gbp+")",kind:"credit",gbp,rides:[],copy:"Vorausbezahltes Guthaben für teilnehmende Fahrgeschäfte und Spielbuden. "+(gbp>=25?"Erreicht den Mindestumsatz für einen freien Eintritt.":"Allein noch unter der £25-Schwelle für freien Eintritt.")}))
  ];
  const byId = Object.fromEntries(offers.map(offer => [offer.id,offer]));
  function offerPurchase(session) {
    return typeof session?.rideId === "string" && session.rideId.startsWith(purchasePrefix)
      ? byId[session.rideId.slice(purchasePrefix.length)] || null : null;
  }
  function purchases(rows, dayId) {
    return (rows || []).filter(r => r.status === "ridden" && offerPurchase(r) &&
      String(r.parkDayId) === String(dayId) && r.parkSlug === parkSlug);
  }
  function options(rows, dayId, rideId) {
    if (!dayId || !String(rideId).startsWith(ridePrefix)) return [];
    const key = rideId.slice(ridePrefix.length);
    return purchases(rows,dayId).flatMap(row => {
      const offer = offerPurchase(row);
      const used = rows.some(r => r.status === "ridden" && r.rideId === rideId &&
        r.parkSlug === parkSlug && String(r.parkDayId) === String(dayId) &&
        r.ticketComboRole === "offer-ride" && String(r.ticketPurchaseId) === String(row.id));
      const list = [];
      if (offer.rides.includes(key) && (offer.kind === "unlimited" || !used)) {
        list.push({value:"included:"+row.id,purchase:row,offer,label:offer.name+" · enthalten (0 €)",role:"offer-ride"});
      }
      if (offer.kind === "credit" || offer.credit) {
        list.push({value:"credit:"+row.id,purchase:row,offer,label:offer.name+" · vollständig aus Guthaben (0 €)",role:"offer-credit"});
      }
      return list;
    });
  }
  const api={parkSlug,purchasePrefix,sourceUrl,offers,byId,offerPurchase,purchases,options};
  if (typeof module !== "undefined" && module.exports) module.exports=api;
  if (typeof window !== "undefined") window.NAEHEN_LONDON_PASSES=api;
})();
