const navToggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".site-nav");
const bookingForm = document.querySelector("#booking-form");
const formStatus = document.querySelector("#form-status");
const contactForm = document.querySelector("#contact-form");
const contactFormStatus = document.querySelector("#contact-form-status");

// Honeypot gegen Spam-Bots: unsichtbares Feld, das Menschen nicht ausfüllen.
// Per JS eingefügt, weil im Editor gespeicherte Seiten die HTML-Templates ersetzen.
[bookingForm, contactForm].forEach((form) => {
  if (!form || form.querySelector('input[name="website"]')) return;
  const trap = document.createElement("input");
  trap.type = "text";
  trap.name = "website";
  trap.tabIndex = -1;
  trap.autocomplete = "off";
  trap.setAttribute("aria-hidden", "true");
  trap.style.cssText = "position:absolute;left:-10000px;width:1px;height:1px;opacity:0";
  form.prepend(trap);
});
const year = document.querySelector("#year");
const pitchSelectionStatus = document.querySelector("#pitch-selection-status");
const preferredPitchInput = document.querySelector("#preferred-pitch");
const estimatedTotalInput = document.querySelector("#estimated-total");
const totalPriceElement = document.querySelector("#booking-total-price");
const totalMetaElement = document.querySelector("#booking-total-meta");
const selectedPitchEstimateElement = document.querySelector("#booking-selected-pitch");
const childrenAgeWarningElement = document.querySelector("#children-age-warning");
const priceBreakdownElement = document.querySelector("#booking-price-breakdown");
const zoneDetailTriggers = document.querySelectorAll("[data-zone-detail-trigger]");
const pitchDetailModal = document.querySelector("#pitch-detail-modal");
const pitchDetailMap = document.querySelector("#pitch-detail-map");
const pitchDetailTitle = document.querySelector("#pitch-detail-title");
const pitchDetailSubtitle = document.querySelector("#pitch-detail-subtitle");
const pitchDetailCloseButtons = document.querySelectorAll("[data-detail-close]");
const pitchTemplates = document.querySelectorAll(".pitch-template-store template");
const pricingTable = document.querySelector(".pricing-table");
const availabilityArrivalInput = document.querySelector("#availability-arrival");
const availabilityDepartureInput = document.querySelector("#availability-departure");
const availabilityCalendarStatus = document.querySelector("#availability-calendar-status");
const availabilityCalendarSummary = document.querySelector("#availability-calendar-summary");
const LANGUAGE_STORAGE_KEY = "siteLanguage";
const originalTextNodeContent = new WeakMap();
let currentLanguage = (() => {
  const queryLanguage = new URLSearchParams(window.location.search).get("lang");
  if (queryLanguage === "de" || queryLanguage === "en") {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, queryLanguage);
    return queryLanguage;
  }

  const storedLanguage = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (storedLanguage === "en") {
    // Der Server rendert die Sprache aus ?lang= (inkl. gepflegter englischer Texte).
    const url = new URL(window.location.href);
    url.searchParams.set("lang", "en");
    window.location.replace(url.href);
  }
  return storedLanguage === "en" ? "en" : "de";
})();

const currencyFormatter = new Intl.NumberFormat("de-AT", {
  style: "currency",
  currency: "EUR",
});
const displayDateTimeFormatter = new Intl.DateTimeFormat("de-AT", {
  timeZone: "Europe/Vienna",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const defaultBootstrap = {
  settings: {
    siteName: "Hiasen Hof am Thiersee",
    bookingPhone: "+43 664 885 305 24",
    bookingRecipientEmail: "info@hiasenhof-thiersee.at",
    senderName: "Camping",
  },
  prices: [
    { key: "adult", label: "Erwachsener ab 15 Jahre", amount: 7.5, category: "person", unit: "night" },
    { key: "touristTaxAdult", label: "Kurtaxe pro Erwachsenem", amount: 3.5, category: "person", unit: "night" },
    { key: "child", label: "Kind 5 bis 14 Jahre", amount: 4.5, category: "person", unit: "night" },
    { key: "wohnmobil", label: "Wohnmobil", amount: 8.5, category: "pitch", unit: "night" },
    { key: "wohnwagen", label: "Wohnwagen mit PKW", amount: 8.5, category: "pitch", unit: "night" },
    { key: "transporter", label: "Transporter / Bus", amount: 7, category: "pitch", unit: "night" },
    { key: "pkw", label: "Auto / Caddy", amount: 4.5, category: "pitch", unit: "night" },
    { key: "motorrad", label: "Motorrad", amount: 3, category: "pitch", unit: "night" },
    { key: "zeltSmall", label: "Zelt bis 4 Personen", amount: 4, category: "pitch", unit: "night" },
    { key: "zeltLarge", label: "Zelt ab 5 Personen", amount: 6, category: "pitch", unit: "night" },
    { key: "hund", label: "Hund", amount: 3.5, category: "pitch", unit: "night" },
    { key: "strom", label: "Strom pauschal", amount: 4, category: "pitch", unit: "night" },
    { key: "umwelt", label: "Umweltgebühr pro Nacht", amount: 2, category: "pitch", unit: "night" },
    { key: "seeNight", label: "Stellplätze am See Zuschlag pro Nacht", amount: 2, category: "surcharge", unit: "night" },
    { key: "seeWeek", label: "Stellplätze am See Zuschlag ab einer Woche", amount: 10, category: "surcharge", unit: "flat" },
    { key: "oneNightHighSeason", label: "Eine Nacht in der Hauptsaison Juli / August", amount: 2, category: "surcharge", unit: "flat" },
  ],
  pitches: [],
};

const range = (start, end) => Array.from({ length: end - start + 1 }, (_, index) => start + index);
const seedPitches = () => {
  const zones = [
    { zone: "wiese3", zoneLabel: "Wiese 3", numbers: range(12, 18) },
    { zone: "wiese1", zoneLabel: "Wiese 1", numbers: range(1, 12) },
    { zone: "wiese2", zoneLabel: "Wiese 2", numbers: range(1, 11) },
    { zone: "see", zoneLabel: "Seeplatz", numbers: range(1, 26) },
  ];

  return zones.flatMap((zone) =>
    zone.numbers.map((number) => ({
      id: `${zone.zone}-${number}`,
      zone: zone.zone,
      zoneLabel: zone.zoneLabel,
      number,
      status: "free",
      active: true,
    })),
  );
};

defaultBootstrap.pitches = seedPitches();

let bootstrapData = structuredClone(defaultBootstrap);
let selectedBookingPitch = null;
let activeDetailZone = null;
let activeDetailReadonly = false;
let liveRefreshTimer = null;
const LIVE_REFRESH_INTERVAL_MS = 15000;
let lastRenderedBootstrapSignature = "";
let availabilityIsLoading = false;

const formatCurrency = (value) => currencyFormatter.format(value);
const t = (de, en) => (currentLanguage === "en" ? en : de);

const escapeAttrValue = (value) =>
  String(value ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const findPrice = (key) => Number(bootstrapData.prices.find((price) => price.key === key)?.amount || 0);
const escapeHtml = (value) =>
  String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const toTelHref = (value) => `tel:${String(value || "").replace(/[^\d+]/g, "")}`;
const formatDateTimeDisplay = (value) => {
  if (!value) {
    return "";
  }

  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value.trim())) {
    return value.trim();
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  const parts = Object.fromEntries(
    displayDateTimeFormatter
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );

  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
};

const normalizeDateOnly = (value) => {
  const raw = String(value || "").trim();
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
};

const formatDateOnlyDisplay = (value) => {
  const dateStr = normalizeDateOnly(value);
  if (!dateStr) return String(value || "-");
  const [year, month, day] = dateStr.split("-");
  return `${day}.${month}.${year}`;
};

const getSelectedAvailabilityRange = () => {
  const arrival =
    normalizeDateOnly(availabilityArrivalInput?.value) ||
    normalizeDateOnly(bookingForm?.querySelector('input[name="arrival"]')?.value);
  const departure =
    normalizeDateOnly(availabilityDepartureInput?.value) ||
    normalizeDateOnly(bookingForm?.querySelector('input[name="departure"]')?.value);

  return {
    arrival,
    departure,
    valid: Boolean(arrival && departure && arrival < departure),
  };
};

const setAvailabilityLoading = (isLoading) => {
  availabilityIsLoading = Boolean(isLoading);

  document.querySelectorAll(".availability-zone-count").forEach((label) => {
    if (availabilityIsLoading) {
      // Farbstatus nur beim Laden entfernen – sonst verliert die Anzeige
      // nach jedem Rendern ihre Farbe (grün/gelb/rot).
      label.classList.remove("is-good", "is-low", "is-full");
      label.classList.add("is-loading");
      label.textContent = t("Suche freie Plätze", "Searching free pitches");
    } else if (label.classList.contains("is-loading") && /is-(good|low|full)/.test(label.className)) {
      label.classList.remove("is-loading");
    }
  });

  if (availabilityCalendarStatus) {
    availabilityCalendarStatus.classList.toggle("is-loading", availabilityIsLoading);
    availabilityCalendarStatus.textContent = availabilityIsLoading
      ? t("Suche freie Plätze", "Searching free pitches")
      : t("Freie Plätze geladen", "Free pitches loaded");
  }

  if (availabilityCalendarSummary && availabilityIsLoading) {
    availabilityCalendarSummary.textContent = t("Aktualisiere Verfügbarkeit für den gewählten Reisezeitraum.", "Updating availability for the selected travel period.");
  }
};

const syncAvailabilityDatesToForm = () => {
  if (!bookingForm) {
    return;
  }

  const arrivalInput = bookingForm.querySelector('input[name="arrival"]');
  const departureInput = bookingForm.querySelector('input[name="departure"]');

  if (arrivalInput && availabilityArrivalInput && arrivalInput.value !== availabilityArrivalInput.value) {
    arrivalInput.value = availabilityArrivalInput.value;
  }

  if (departureInput && availabilityDepartureInput && departureInput.value !== availabilityDepartureInput.value) {
    departureInput.value = availabilityDepartureInput.value;
  }
};

const syncFormDatesToAvailability = () => {
  if (!bookingForm) {
    return;
  }

  const arrivalInput = bookingForm.querySelector('input[name="arrival"]');
  const departureInput = bookingForm.querySelector('input[name="departure"]');

  if (availabilityArrivalInput && arrivalInput && availabilityArrivalInput.value !== arrivalInput.value) {
    availabilityArrivalInput.value = arrivalInput.value;
  }

  if (availabilityDepartureInput && departureInput && availabilityDepartureInput.value !== departureInput.value) {
    availabilityDepartureInput.value = departureInput.value;
  }
};

const translatePriceLabel = (label) =>
  ({
    "Erwachsener ab 15 Jahre": "Adult from 15 years",
    "Kurtaxe pro Erwachsenem": "Tourist tax per adult",
    "Kind 5 bis 14 Jahre": "Child 5 to 14 years",
    Wohnmobil: "Motorhome",
    "Wohnwagen mit PKW": "Caravan with car",
    "Transporter / Bus": "Van / Bus",
    "Auto / Caddy": "Car / Caddy",
    Motorrad: "Motorcycle",
    "Zelt bis 4 Personen": "Tent up to 4 people",
    "Zelt ab 5 Personen": "Tent from 5 people",
    Hund: "Dog",
    "Strom pauschal": "Electricity flat rate",
    "Umweltgebühr pro Nacht": "Environmental fee per night",
    "Stellplätze am See Zuschlag pro Nacht": "Lake pitch surcharge per night",
    "Stellplätze am See Zuschlag ab einer Woche": "Lake pitch surcharge from one week",
    "Eine Nacht in der Hauptsaison Juli / August": "One night in high season July / August",
  }[label] || label);

const TEXT_TRANSLATIONS = {
  "Alle wichtigen Hinweise zu Anreise, Ausstattung, Seezugang, Kantine und Reservierung.": "All important information about arrival, facilities, lake access, canteen and reservations.",
  "Den Campingplatz erreichen Sie mühelos über Kufstein oder über die bayrische Grenze, wenn Sie über Bayrischzell anreisen.": "You can easily reach the campsite via Kufstein or via the Bavarian border when arriving through Bayrischzell.",
  "Direkt vor Ort": "Right on site",
  "Unser Platz verbindet Seezugang, praktische Ausstattung und eine entspannte Atmosphäre mit kurzen Wegen vor Ort.": "Our campsite combines direct lake access, practical facilities and a relaxed atmosphere with short walking distances on site.",
  "Ausstattung": "Facilities",
  "Unser Campingplatz verfügt über Sanitäranlagen, Waschmaschine und Trockner, Stromanschlüssen, einer Mülltrennstation, einer Chemietoilette, Nachtbeleuchtung, Telefonzelle und einen Spielplatz für die Kinder.": "Our campsite offers sanitary facilities, washing machine and dryer, electricity hookups, waste separation, a chemical toilet, night lighting, a telephone booth and a playground for children.",
  "Seezugang": "Lake access",
  "Es gibt einen eigenen Zugang zum See. Achtung: Auf der Liegewiese direkt am See ist eine Badekarte notwendig. Für das Liegen am reservierten Platz natürlich nicht. Eine Saisonkarte können Sie bei uns in der Kantine erwerben.": "There is direct access to the lake. Please note: a bathing pass is required for the lakeside lawn itself. Of course not for staying at your reserved pitch. A season pass can be purchased at our canteen.",
  "Kantine": "Canteen",
  "Ebenso können Sie jederzeit bei uns in der Kantine in der Hochsaison täglich ab 10:00 Uhr eine Erfrischung zu sich nehmen, eine Kleinigkeit essen oder sich bei einem leckeren Eis abkühlen.": "You can also stop by our canteen at any time, open daily from 10:00 during high season, for refreshments, a snack or a good ice cream.",
  "Grillen": "Barbecue rules",
  "Seit dem 15.04.22 darf auf allen Campingplätzen in Tirol nur noch mit Gas- oder Elektrogriller gegrillt werden. Gasgriller benötigen eine Überprüfung der Ventile und Anschlüsse spätestens nach allen zwei Jahren. Das Grillen mit Holzkohle und offenem Feuer ist nicht mehr gestattet.": "Since 15/04/22, only gas or electric barbecues are permitted on campsites in Tyrol. Gas barbecues require inspection of valves and connections at least every two years. Charcoal and open-fire barbecues are no longer allowed.",
  "Reservierung": "Reservation",
  "Wir bitten Sie in der Hochsaison wenn es möglich ist zu reservieren unter info@hiasenhof-thiersee.at. Ihren Wunschplatz können Sie gerne angeben.": "During high season we kindly ask you to reserve in advance where possible at info@hiasenhof-thiersee.at. You are welcome to mention your preferred pitch.",
  "Bezahlung": "Payment",
  "Die Rechnung bitte immer bei Ankunft oder einen Tag vor Abreise bis spätestens 18:00 Uhr begleichen.": "Please settle the invoice on arrival or one day before departure by 18:00 at the latest.",
  "Anreise / Abreise": "Arrival / Departure",
  "Anreise ab 10:00 Uhr, Abreise bis 10:00 Uhr in der Hochsaison, also im Juli und August.": "Arrival from 10:00, departure by 10:00 during high season, meaning July and August.",
  "Sommer und Winter gleich stark gedacht": "Summer and winter equally well considered",
  "Thiersee ist Ausgangspunkt für viele Sport- und Freizeitmöglichkeiten. Hier sind sie sauber nach Saison geordnet.": "Thiersee is the starting point for many sports and leisure opportunities. Here they are neatly organised by season.",
  "Badestrand und Seezeit": "Beach and lake time",
  "Direkt vom Platz ans Wasser, mit kurzen Wegen für entspannte Tage ohne Logistikstress.": "From your pitch straight to the water, with short distances for relaxed days without logistical stress.",
  "Wandern und Bergwelten": "Hiking and mountain landscapes",
  "Viele Touren starten direkt rund um Thiersee und machen den Platz zum unkomplizierten Basislager.": "Many tours start directly around Thiersee and make the campsite an uncomplicated base camp.",
  "Kufstein als Tagesziel": "Kufstein as a day-trip destination",
  "Altstadt, Festung, Glasbläserei Riedel und ein schneller Stadtbummel sind leicht erreichbar.": "The old town, fortress, Riedel glassworks and a quick city stroll are all easy to reach.",
  "Ganzjährig geöffnet": "Open all year",
  "Sommer- und Winteraufenthalte sind möglich und geben dem Platz auch außerhalb der Hauptsaison Relevanz.": "Summer and winter stays are both possible and make the campsite attractive even outside the main season.",
  "Ruhiger Rückzugsort": "Quiet retreat",
  "Wenn der See und die Berglandschaft winterlicher werden, wirkt der Platz eher still und reduziert als hektisch.": "When the lake and mountain scenery become more wintry, the campsite feels calm and reduced rather than hectic.",
  "Flexible Ausflüge": "Flexible excursions",
  "Auch in der kalten Jahreszeit bleiben Kufstein und das Thierseetal sinnvolle Ziele für kleine Tagesprogramme.": "Even in the colder season, Kufstein and the Thiersee valley remain worthwhile destinations for small day plans.",
  "Die offiziellen Empfehlungen des Hiasen Hofs jetzt direkt unten als klickbare Links gesammelt.": "The official Hiasen Hof recommendations are now collected directly below as clickable links.",
  "Ausflugsziele": "Excursion destinations",
  "Kulturstätten": "Cultural sites",
  "Freizeitparks": "Leisure parks",
  "Sport": "Sports",
  "Alle Tagespreise auf einen Blick": "All daily prices at a glance",
  "Die Preisübersicht gilt ab 01.05.2025.": "The price overview is valid from 01/05/2025.",
  "Zusätzliche Hinweise": "Additional notes",
  "Stellplätze am See: plus EUR 2,00 pro Nacht, bei einer Woche EUR 10,00 Aufschlag": "Lake pitches: plus EUR 2.00 per night, EUR 10.00 surcharge from one week.",
  "Eine Nacht in der Hauptsaison Juli und August: plus EUR 2,00 pro Nacht": "One night during high season in July and August: plus EUR 2.00 per night.",
  "Kinder unter 5 Jahren sind laut aktueller Preisinfo frei": "According to the current price information, children under 5 stay free.",
  "Freie Stellplätze": "Free pitches",
  "Downloads und Dauercamping": "Downloads and seasonal camping",
  "Lageplan herunterladen": "Download site map",
  "oder per E-Mail für Warteliste und Sommerstellplätze anfragen.": "or ask by email for the waiting list and summer pitches.",
  "Buchungsanfrage direkt vorbereiten": "Prepare your booking request directly",
  "Freien Wunschplatz auswählen, Hinweise prüfen und die Anfrage direkt an den Hiasen Hof übermitteln. Verbindlich wird die Buchung erst mit Rückantwort.": "Choose your preferred free pitch, review the notes and send your request directly to Hiasen Hof. The booking only becomes binding once you receive a reply.",
  "Wunschplatz": "Preferred pitch",
  "Freien Stellplatz direkt auswählen": "Choose your free pitch directly",
  "Weiße Plätze sind frei und können direkt gewählt werden. Orange Plätze sind reserviert und rote Plätze aktuell besetzt.": "White pitches are free and can be selected directly. Orange pitches are reserved and red pitches are currently occupied.",
  "Hinweise zur Anfrage": "Request notes",
  "Die Buchung wird erst durch unsere Rückantwort wirksam.": "The booking only becomes valid after our reply.",
  "Bei kurzfristigen Buchungen für denselben Tag bitte anrufen.": "For short-notice bookings for the same day, please call us.",
  "Für Hauptsaison in Juli und August sowie für Gruppenbuchungen ist eine Anzahlung nötig.": "For the high season in July and August and for group bookings, a deposit is required.",
  "Spontane Anreisen ohne Anzahlung sind jederzeit möglich.": "Spontaneous arrivals without a deposit are possible at any time.",
  "Für Gäste mit nur einer Nacht in der Hauptsaison sind keine Reservierungen notwendig.": "For guests staying only one night during high season, reservations are not necessary.",
  "Kontakt und Reservierung": "Contact and reservation",
  "Anfragen zu Reservierungen und Buchungen werden direkt über das Formular gespeichert. In dringenden Fällen ist telefonische Rückfrage natürlich ebenfalls möglich.": "Reservation and booking requests are stored directly via the form. In urgent cases, a phone call is of course also possible.",
  "Buchungsdaten": "Booking details",
  "Pflichtfelder sind markiert. Der Wunschplatz wird direkt mit der Anfrage übermittelt.": "Required fields are marked. The preferred pitch is sent directly with the request.",
  "Name": "Name",
  "Straße": "Street",
  "PLZ / Ort": "ZIP / City",
  "Land": "Country",
  "E-Mail": "Email",
  "Telefon": "Phone",
  "Anreise": "Arrival",
  "Abreise": "Departure",
  "Anzahl Personen": "Number of guests",
  "Erwachsene": "Adults",
  "Kinder": "Children",
  "Alter der Kinder": "Children's ages",
  "Geschätzter Gesamtpreis": "Estimated total price",
  "Preisrechner": "Price calculator",
  "Richtwert auf Basis der aktuellen Preisseite. Kinder werden hier als 5 bis 14 Jahre gerechnet; Kinder unter 5 Jahren sind laut Preisinfo frei.": "Estimated value based on the current price page. Children are calculated here as 5 to 14 years old; according to the price information, children under 5 stay free.",
  "Zusätzliche Informationen / spezielle Wünsche": "Additional information / special requests",
  "Anfrage senden": "Send request",
  "Die wichtigsten Bereiche auf einen Blick": "The most important areas at a glance",
  "Alle wichtigen Themen sind hier kurz gebündelt, damit Gäste schnell zur passenden Seite für Aufenthalt, Preise, Anfrage und Anreise finden.": "All key topics are briefly collected here so guests can quickly find the right page for their stay, prices, request and directions.",
  "Ausstattung, Seezugang, Kantine, Regeln und alle praktischen Hinweise zum Aufenthalt.": "Facilities, lake access, canteen, rules and all practical information for your stay.",
  "Sommer und Winter sowie Ausflugsziele, Kultur, Freizeitparks und Sport in der Umgebung.": "Summer and winter as well as excursions, culture, leisure parks and sports in the surrounding area.",
  "Alle Tagespreise kompakt in einer sauber lesbaren Übersicht.": "All daily prices in a compact and clearly readable overview.",
  "Formular ausfüllen und Wunschstellplatz direkt mit der Anfrage übermitteln.": "Fill out the form and send your preferred pitch directly with the request.",
  "Adresse, Karte und Anfahrtsbeschreibung getrennt auf einer eigenen Seite.": "Address, map and directions clearly separated on their own page.",
  "Adresse, Karte und Wege zum Platz": "Address, map and routes to the campsite",
  "Adresse, Karte und Anfahrtsinfos sind hier auf einer eigenen Seite konzentriert und klarer lesbar aufbereitet.": "Address, map and arrival information are concentrated here on a dedicated page and prepared in a clearer way.",
  "Von München kommend": "Arriving from Munich",
  "Über die A8 Richtung Salzburg, dann am Dreieck Inntal auf die A93 Richtung Kufstein / Innsbruck.": "Take the A8 towards Salzburg, then at Dreieck Inntal continue onto the A93 towards Kufstein / Innsbruck.",
  "Weiter auf die A12, Ausfahrt Kufstein Nord nehmen und der Beschilderung nach Thiersee folgen.": "Continue on the A12, take the Kufstein Nord exit and follow the signs to Thiersee.",
  "Bis Kufstein Süd besteht keine Vignettenpflicht.": "No motorway vignette is required up to Kufstein Süd.",
  "Von Bayrischzell kommend": "Arriving from Bayrischzell",
  "Über die B307 Richtung Bayrischzell und dann auf die Tiroler Straße abbiegen.": "Take the B307 towards Bayrischzell and then turn onto the Tyrolean road.",
  "Der Landstraße rund 11 km Richtung Vorderthiersee folgen.": "Follow the country road for about 11 km towards Vorderthiersee.",
  "Kontaktformular": "Contact form",
  "Allgemeine Fragen können hier direkt übermittelt werden. Die Nachricht wird intern gespeichert und ist in der Admin-Konsole sichtbar.": "General questions can be sent directly here. The message is stored internally and is visible in the admin console.",
  "Muss ich reservieren": "Do I need a reservation",
  "In der Hochsaison ist Reservierung sinnvoll. Für denselben Tag bitte anrufen.": "During high season, making a reservation is recommended. For the same day, please call us.",
  "Wie funktioniert die Buchung": "How does booking work",
  "Die Anfrage wird gesendet, verbindlich wird sie erst mit Rückantwort vom Hiasen Hof.": "The request is sent, but it only becomes binding once you receive a reply from Hiasen Hof.",
  "Impressum": "Legal notice",
  "Verantwortlich für den Inhalt und rechtliche Hinweise zum Onlineangebot.": "Responsible for the content and legal information on the online offering.",
  "Verantwortlich für den Inhalt": "Responsible for content",
  "Bankverbindung": "Bank details",
  "Inhalt des Onlineangebotes": "Content of the online offering",
  "Verweise und Links": "References and links",
  "Urheber- und Kennzeichenrecht": "Copyright and trademark law",
  "Rechtswirksamkeit dieses Haftungsausschlusses": "Legal validity of this disclaimer",
  // Kontaktformular (anreise.html)
  "Betreff": "Subject",
  "Nachricht": "Message",
  "Nachricht senden": "Send message",
  // Buchungsformular (buchen.html)
  "Anreisetag": "Arrival date",
  "Abreisetag": "Departure date",
  "Platzwahl": "Pitch selection",
  "Bitte hier Ihre Daten eintragen.": "Please enter your details here.",
  "Lageplan als PDF": "Site map (PDF)",
  "Noch keine berechenbaren Reisedaten": "No travel dates to calculate yet",
  // Lageplan / Detailansicht (buchen.html)
  "Reisezeitraum": "Travel period",
  "Detailansicht": "Detail view",
  "Detailansicht öffnen": "Open detail view",
  "Zonenwahl": "Choose a zone",
  "Stellplätze und Bereiche": "Pitches and areas",
  "Zone auf der Karte oder in der Liste wählen, um alle Stellplätze im Detail zu sehen.": "Pick a zone on the map or in the list to see all its pitches in detail.",
  "Schließen": "Close",
  // Aktivitäten-Seite / index Übersichtskarten
  "Aktivitäten": "Activities",
  "Ausflugsziele, Freizeitparks, Kulturstätten und Sport": "Excursions, leisure parks, cultural sites and sports",
  // Allgemeines
  "Camping am Thiersee": "Camping at Lake Thiersee",
};

const ATTRIBUTE_TRANSLATIONS = {
  "Allgemeine Anfrage": "General inquiry",
  "Ihre Nachricht an den Hiasen Hof": "Your message to Hiasen Hof",
  "Späte Anreise, weitere Infos": "Late arrival, further information",
  "z. B. 4,8 oder 4 8": "e.g. 4,8 or 4 8",
  "Buchungsanfrage für den Hiasen Hof direkt online vorbereiten und intern übermitteln.": "Prepare your booking request for Hiasen Hof online and send it internally.",
  "Preisübersicht des Hiasen Hofs mit Tagespreisen und Zusatzhinweisen.": "Price overview of Hiasen Hof with daily rates and additional notes.",
  "Adresse, Karte und Anfahrtsbeschreibung für den Hiasen Hof am Thiersee.": "Address, map and arrival directions for Hiasen Hof at Lake Thiersee.",
  "Sommer- und Winteraktivitäten sowie Ausflugsziele rund um Thiersee und Kufstein.": "Summer and winter activities as well as excursion destinations around Thiersee and Kufstein.",
  "Impressum und rechtliche Hinweise des Hiasen Hofs am Thiersee.": "Legal notice and legal information for Hiasen Hof at Lake Thiersee.",
  "Alle wichtigen Informationen zum Campingplatz des Hiasen Hofs am Thiersee.": "All important information about the Hiasen Hof campsite at Lake Thiersee.",
  "Wiese 1 Detailansicht": "Wiese 1 detailed view",
  "Wiese 2 Detailansicht": "Wiese 2 detailed view",
  "Wiese 3 Detailansicht": "Wiese 3 detailed view",
  "Seeplätze Detailansicht": "Lake pitches detailed view",
  "Luftbild des Hiasen Hofs am Thiersee": "Aerial view of Hiasen Hof at Lake Thiersee",
  "Zonen": "Zones",
  "Zurück zur Übersicht": "Back to overview",
  "Zone antippen zum Hineinzoomen": "Tap a zone to zoom in",
  "Suche freie Plätze": "Searching free pitches",
  // Karte / Accessibility
  "Karte Hiasen Hof": "Map Hiasen Hof",
  "Detailansicht schließen": "Close detail view",
  "Hiasen Hof Startseite": "Hiasen Hof homepage",
  "Hauptnavigation": "Main navigation",
  "Status der Stellplätze": "Pitch status",
  "Lageplan mit Stellplatzstatus": "Site plan with pitch status",
};

const normalizedZoneMeta = {
  wiese1: {
    title: "Wiese 1",
    subtitle: "Plätze 1 bis 12",
    note: "Zone Wiese 1",
    theme: "is-wiese",
    image: "./assets/zone-wiese1.jpg",
  },
  wiese2: {
    title: "Wiese 2",
    subtitle: "Plätze 1 bis 11",
    note: "Zone Wiese 2",
    theme: "is-wiese",
    image: "./assets/zone-wiese2.jpg",
  },
  wiese3: {
    title: "Wiese 3",
    subtitle: "Plätze 12 bis 18",
    note: "Zone Wiese 3",
    theme: "is-wiese",
    image: "./assets/zone-wiese3.jpg",
  },
  see: {
    title: "Seeplätze",
    subtitle: "Plätze 1 bis 26",
    note: "Zone Seeplätze",
    theme: "is-see",
    image: "./assets/zone-see.jpg",
  },
};

const fallbackPitchLayouts = {
  wiese1: [
    { number: 1, left: "33.1%", top: "32.92%" },
    { number: 2, left: "41.69%", top: "32.92%" },
    { number: 3, left: "50.28%", top: "32.92%" },
    { number: 4, left: "58.88%", top: "32.92%" },
    { number: 5, left: "33.1%", top: "53.97%" },
    { number: 6, left: "41.69%", top: "53.97%" },
    { number: 7, left: "50.28%", top: "53.97%" },
    { number: 8, left: "58.88%", top: "53.97%" },
    { number: 9, left: "33.1%", top: "75.03%" },
    { number: 10, left: "41.69%", top: "75.03%" },
    { number: 11, left: "50.28%", top: "75.03%" },
    { number: 12, left: "58.88%", top: "75.03%" },
  ],
  wiese2: [
    { number: 6, left: "40.2%", top: "20.55%" },
    { number: 7, left: "44.42%", top: "20.55%" },
    { number: 8, left: "48.64%", top: "20.55%" },
    { number: 9, left: "52.86%", top: "20.55%" },
    { number: 10, left: "57.07%", top: "20.55%" },
    { number: 5, left: "40.2%", top: "44.23%" },
    { number: 11, left: "57.07%", top: "44.23%" },
    { number: 4, left: "41.78%", top: "70.86%" },
    { number: 3, left: "46.53%", top: "70.86%" },
    { number: 2, left: "51.27%", top: "70.86%" },
    { number: 1, left: "56.02%", top: "70.86%" },
  ],
  wiese3: [
    { number: 15, left: "41.4%", top: "27.25%" },
    { number: 16, left: "45.95%", top: "27.25%" },
    { number: 17, left: "50.49%", top: "27.25%" },
    { number: 14, left: "42.31%", top: "57.73%" },
    { number: 12, left: "46.86%", top: "57.73%" },
    { number: 13, left: "51.4%", top: "57.73%" },
    { number: 18, left: "55.95%", top: "57.73%" },
  ],
  see: [
    { number: 1, left: "17.61%", top: "30.15%" },
    { number: 2, left: "25.82%", top: "31.66%" },
    { number: 3, left: "34.71%", top: "34.55%" },
    { number: 4, left: "42.68%", top: "36.86%" },
    { number: 5, left: "50.55%", top: "37.05%" },
    { number: 6, left: "58.1%", top: "36.67%" },
    { number: 7, left: "64.2%", top: "38.79%" },
    { number: 8, left: "70.93%", top: "40.33%" },
    { number: 9, left: "77.03%", top: "48.23%" },
    { number: 10, left: "67.51%", top: "61.91%" },
    { number: 11, left: "61.1%", top: "60.17%" },
    { number: 12, left: "53.44%", top: "59.4%" },
    { number: 13, left: "46.92%", top: "58.44%" },
    { number: 14, left: "38.75%", top: "58.44%" },
    { number: 15, left: "29.95%", top: "55.93%" },
    { number: 16, left: "23.23%", top: "52.85%" },
    { number: 17, left: "21.57%", top: "63.64%" },
    { number: 18, left: "28.92%", top: "66.53%" },
    { number: 19, left: "38.02%", top: "69.03%" },
    { number: 20, left: "44.44%", top: "70.58%" },
    { number: 21, left: "51.68%", top: "70.96%" },
    { number: 22, left: "58.0%", top: "71.73%" },
    { number: 23, left: "66.37%", top: "73.46%" },
    { number: 24, left: "73.72%", top: "82.39%" },
    { number: 25, left: "74.55%", top: "70.19%" },
    { number: 26, left: "15.78%", top: "50.54%" },
  ],
};

const getZoneDisplayName = (zone) => normalizedZoneMeta[zone]?.title || zone;
const formatPitchLabel = (zone, number) => `${getZoneDisplayName(zone)}, Stellplatz ${number}`;
const getPitchTemplate = (zone) => document.querySelector(`#pitch-template-${zone}`);
const getPriceLabel = (key, fallback) => {
  const price = bootstrapData.prices.find((entry) => entry.key === key);
  if (currentLanguage === "en" && price?.labelEn) return price.labelEn;
  const label = price?.label || fallback;
  return currentLanguage === "en" ? translatePriceLabel(label) : label;
};
const getFallbackLayout = (zone) => fallbackPitchLayouts[zone] || [];
const isBookingOptionPrice = (price) =>
  window.Pricing ? window.Pricing.isBookingOption(price) : typeof price.bookingOption === "boolean"
    ? price.bookingOption
    : price.category === "pitch" && !["strom", "umwelt"].includes(String(price.key || ""));
const getPitchOptionValue = (price) => String(price.selectionValue || price.label || price.key || "");
const getBookingPitchOptions = () => bootstrapData.prices.filter((price) => isBookingOptionPrice(price));
const getPriceByBookingSelection = (selection) => {
  const normalized = String(selection || "").trim();
  return (
    bootstrapData.prices.find(
      (entry) =>
        getPitchOptionValue(entry) === normalized ||
        String(entry.label || "").trim() === normalized ||
        String(entry.key || "").trim() === normalized,
    ) || null
  );
};

const groupedPitches = () => {
  const groups = new Map();

  bootstrapData.pitches
    .filter((pitch) => pitch.active)
    .sort((a, b) => {
      if (a.zone === b.zone) {
        return a.number - b.number;
      }
      return a.zone.localeCompare(b.zone);
    })
    .forEach((pitch) => {
      if (!groups.has(pitch.zone)) {
        groups.set(pitch.zone, []);
      }
      groups.get(pitch.zone).push(pitch);
    });

  return groups;
};

const updateAvailabilityCalendarSummary = () => {
  if (!availabilityCalendarSummary) {
    return;
  }

  const range = getSelectedAvailabilityRange();

  if (!range.valid) {
    availabilityCalendarSummary.textContent = t("Bitte Reisezeitraum wählen.", "Please choose travel dates.");
    return;
  }

  const total = (bootstrapData.pitches || []).length;
  const free = (bootstrapData.pitches || []).filter((pitch) => pitch.status === "free").length;
  availabilityCalendarSummary.textContent =
    free === 0
      ? t("Keine freien Plätze im gewählten Reisezeitraum.", "No free pitches in the selected travel period.")
      : `${t("Im gewählten Reisezeitraum sind noch", "In the selected travel period there are still")} ${free} ${free === 1 ? t("freier Platz", "free pitch") : t("freie Plätze", "free pitches")} ${t("von", "out of")} ${total}.`;
};

const getDefaultTemplatePointPosition = (index) => {
  const positions = [
    { left: "50%", top: "50%" },
    { left: "42%", top: "50%" },
    { left: "58%", top: "50%" },
    { left: "50%", top: "40%" },
    { left: "50%", top: "60%" },
    { left: "42%", top: "40%" },
    { left: "58%", top: "40%" },
    { left: "42%", top: "60%" },
    { left: "58%", top: "60%" },
  ];

  return positions[index] || { left: "50%", top: "50%" };
};

const createTemplatePitchPoint = (number, position) => {
  const point = document.createElement("button");
  point.type = "button";
  point.className = "pitch-point";
  point.dataset.pitchNumber = String(number);
  point.style.left = position.left;
  point.style.top = position.top;
  point.textContent = String(number);
  return point;
};

// Mitte der Zone (Schwerpunkt des Umrisses) in % des Zonen-Ausschnitts, damit
// neue Plätze innerhalb der Zone erscheinen. index versetzt mehrere neue Plätze.
const getZoneCenterPosition = (zone, index = 0) => {
  const box = typeof ZONE_MAP_BOXES !== "undefined" ? ZONE_MAP_BOXES[zone] : null;
  const points = String((typeof ZONE_MAP_POLYGONS !== "undefined" && ZONE_MAP_POLYGONS[zone]) || "")
    .trim()
    .split(/\s+/)
    .map((pair) => pair.split(",").map(Number))
    .filter((pair) => pair.length === 2 && pair.every(Number.isFinite));
  if (!box || points.length === 0) {
    return getDefaultTemplatePointPosition(index);
  }
  const cx = points.reduce((sum, [x]) => sum + x, 0) / points.length;
  const cy = points.reduce((sum, [, y]) => sum + y, 0) / points.length;
  const offset = (index % 5) * 2;
  const left = Math.max(2, Math.min(98, ((cx - box.x) / box.w) * 100 + offset));
  const top = Math.max(2, Math.min(98, ((cy - box.y) / box.h) * 100 + offset));
  return { left: `${left.toFixed(2)}%`, top: `${top.toFixed(2)}%` };
};

const reconcilePitchTemplateWithPitches = (zone, pitches) => {
  const template = getPitchTemplate(zone);
  const overlay = template?.content?.querySelector(".pitch-detail-overlay");

  if (!template || !overlay) {
    return;
  }

  // Punkte ohne passenden Platz bleiben in der Vorlage (z. B. inaktive Plätze
  // behalten so ihre Position), gezeichnet werden nur vorhandene Plätze.
  const existingNumbers = new Set(
    Array.from(overlay.querySelectorAll("[data-pitch-number]")).map((point) => String(point.dataset.pitchNumber || "").trim()),
  );

  pitches
    .filter((pitch) => !existingNumbers.has(String(pitch.number)))
    .forEach((pitch, index) => {
      overlay.appendChild(createTemplatePitchPoint(pitch.number, getZoneCenterPosition(zone, index)));
    });
};

const parseChildAges = (value) =>
  String(value || "")
    .split(/[^\d]+/)
    .filter(Boolean)
    .map((entry) => Number(entry))
    .filter((entry) => Number.isFinite(entry) && entry >= 0);

const normalizeChildAges = (value) => parseChildAges(value).join(", ");

const updateEstimatePitch = (preferredPitch) => {
  if (!selectedPitchEstimateElement) {
    return;
  }

  selectedPitchEstimateElement.textContent = preferredPitch
    ? `${t("Platz", "Pitch")}: ${preferredPitch}`
    : `${t("Platz", "Pitch")}: ${t("Noch kein Wunschstellplatz ausgewählt.", "No preferred pitch selected yet.")}`;
};

const updateChildrenAgeWarning = (invalidAgeCount) => {
  if (!childrenAgeWarningElement) {
    return;
  }

  childrenAgeWarningElement.textContent =
    invalidAgeCount > 0 ? t("Kinder ab 15 Jahren werden als Erwachsene berechnet.", "Children aged 15 and above are charged as adults.") : "";
};

const renderEstimate = ({ total, nights, breakdown, message }) => {
  if (!totalPriceElement || !totalMetaElement || !priceBreakdownElement || !estimatedTotalInput) {
    return;
  }

  totalPriceElement.textContent = formatCurrency(total);
  totalMetaElement.textContent = message;
  estimatedTotalInput.value = total > 0 ? formatCurrency(total) : "";
  priceBreakdownElement.innerHTML = "";

  if (breakdown.length === 0) {
    const listItem = document.createElement("li");
    const label = document.createElement("span");
    const amount = document.createElement("span");
    label.textContent = t("Noch keine berechenbaren Reisedaten", "No billable travel dates yet");
    amount.textContent = formatCurrency(0);
    listItem.append(label, amount);
    priceBreakdownElement.appendChild(listItem);
    return;
  }

  breakdown.forEach((item) => {
    const listItem = document.createElement("li");
    const label = document.createElement("span");
    const amount = document.createElement("span");
    label.textContent = item.label;
    amount.textContent = formatCurrency(item.amount);
    listItem.append(label, amount);
    priceBreakdownElement.appendChild(listItem);
  });
};

// Auswahl im Buchungsformular → { priceKey: Anzahl }
const getSelectedExtras = (form = bookingForm) => {
  const extras = {};
  if (!form) {
    return extras;
  }
  form.querySelectorAll("[data-extra-key]").forEach((input) => {
    const count = input.type === "checkbox" ? (input.checked ? 1 : 0) : Math.max(0, Math.min(20, Math.floor(Number(input.value) || 0)));
    if (count > 0) {
      extras[input.dataset.extraKey] = count;
    }
  });
  return extras;
};

const estimateLineLabel = (line) => {
  const nightsText = `${line.nights} ${line.nights === 1 ? t("Nacht", "night") : t("Nächte", "nights")}`;
  if (line.key === "childFree") {
    return `${line.qty} ${line.qty === 1 ? t("Kind", "child") : t("Kinder", "children")} ${t("unter 5 Jahren", "under 5 years")}`;
  }
  const personKeys = ["adult", "touristTaxAdult", "child"];
  const flatKeys = ["seeWeek", "oneNightHighSeason"];
  const prefix = personKeys.includes(line.key) || line.qty > 1 ? `${line.qty} x ` : "";
  const suffix = flatKeys.includes(line.key) ? "" : ` x ${nightsText}`;
  return `${prefix}${getPriceLabel(line.key, line.key)}${suffix}`;
};

const updateBookingEstimate = () => {
  if (!bookingForm || !window.Pricing) {
    return 0;
  }

  const data = new FormData(bookingForm);
  const arrival = data.get("arrival");
  const departure = data.get("departure");
  const children = Number(data.get("children") || 0);
  const childAges = parseChildAges(data.get("childrenAge")).slice(0, Math.max(children, 0));
  const preferredPitch = String(data.get("preferredPitch") || "");

  updateEstimatePitch(preferredPitch);
  updateChildrenAgeWarning(childAges.filter((age) => age >= 15).length);

  const calc = window.Pricing.calculate({
    arrival,
    departure,
    adults: Number(data.get("adults") || 0),
    children,
    childrenAge: data.get("childrenAge"),
    extras: getSelectedExtras(),
    zone: /^(see|lake)/i.test(preferredPitch) ? "see" : preferredPitch,
    prices: bootstrapData.prices,
  });

  if (calc.nights === 0) {
    renderEstimate({
      total: 0,
      nights: 0,
      breakdown: [],
      message: t("Bitte An- und Abreise wählen, damit der Preis berechnet werden kann.", "Please select arrival and departure so the price can be calculated."),
    });
    return 0;
  }

  renderEstimate({
    total: calc.total,
    nights: calc.nights,
    breakdown: calc.lines.map((line) => ({ label: estimateLineLabel(line), amount: line.amount })),
    message: `${calc.nights} ${calc.nights === 1 ? t("Nacht", "night") : t("Nächte", "nights")} ${t("berechnet.", "calculated.")}`,
  });

  return calc.total;
};

const renderPricingTable = () => {
  if (!pricingTable) {
    return;
  }

  pricingTable.innerHTML = (window.Pricing ? window.Pricing.normalizePrices(bootstrapData.prices).filter((price) => price.active) : bootstrapData.prices)
    .map(
      (price) => `
        <div class="pricing-row">
          <span>${escapeAttrValue(currentLanguage === "en" ? price.labelEn || translatePriceLabel(price.label) : price.label)}</span>
          <strong>${formatCurrency(Number(price.amount || 0))}</strong>
        </div>
      `,
    )
    .join("");
};

const renderBookingPitchOptions = () => {
  const bookingOptionsContainer = document.querySelector("#booking-pitch-options");
  if (!bookingOptionsContainer) {
    return;
  }

  const current = getSelectedExtras();
  const options = getBookingPitchOptions().map((price) => (window.Pricing ? window.Pricing.normalizePrice(price) : price));
  const label = (price) => escapeAttrValue(currentLanguage === "en" ? price.labelEn || translatePriceLabel(price.label) : price.label);

  // Häkchen-Positionen (z. B. Strom) am Ende, über die ganze Breite
  bookingOptionsContainer.innerHTML = [
    ...options.filter((price) => price.when !== "check").map(
      (price) => `<label class="booking-qty-row"><span>${label(price)}</span><input type="number" min="0" max="20" inputmode="numeric" placeholder="0" data-extra-key="${escapeAttrValue(price.key)}" name="extra-${escapeAttrValue(price.key)}" value="${current[price.key] || ""}"></label>`,
    ),
    ...options.filter((price) => price.when === "check").map(
      (price) => `<label class="booking-strom-row"><input type="checkbox" data-extra-key="${escapeAttrValue(price.key)}" name="extra-${escapeAttrValue(price.key)}"${current[price.key] ? ' checked=""' : ""}> <span>${label(price)}</span></label>`,
    ),
  ].join("");
};

const getZoneAvailability = (pitches) => {
  const freeCount = pitches.filter((pitch) => pitch.status === "free").length;
  let state = "is-good";
  if (freeCount === 0) {
    state = "is-full";
  } else if (freeCount / pitches.length <= 0.4) {
    state = "is-low";
  }
  const text =
    freeCount === 0
      ? t("Keine freien Plätze", "No free pitches")
      : `${t("Noch", "Still")} ${freeCount} ${t("freie", "free")} ${freeCount === 1 ? t("Platz", "pitch") : t("Plätze", "pitches")}`;
  return { freeCount, state, text };
};

const formatZoneRange = (pitches) =>
  pitches.length > 0
    ? `${t("Plätze", "Pitches")} ${pitches[0].number} ${t("bis", "to")} ${pitches[pitches.length - 1].number}`
    : t("Keine aktiven Plätze", "No active pitches");

const renderSitePlan = () => {
  const groups = groupedPitches();
  const zoneSelectors = [
    { zone: "wiese3", selector: ".zone-wiese3, .availability-zone-wiese3" },
    { zone: "wiese1", selector: ".zone-wiese1, .availability-zone-wiese1" },
    { zone: "wiese2", selector: ".zone-wiese2, .availability-zone-wiese2" },
    { zone: "see", selector: ".zone-see, .availability-zone-see" },
  ];

  zoneSelectors.forEach(({ zone, selector }) => {
    const sections = Array.from(document.querySelectorAll(selector));
    const pitches = groups.get(zone) || [];
    const countLabels = [
      ...sections.map((section) => section.querySelector(".availability-zone-count")),
      ...document.querySelectorAll(`[data-zone-count="${zone}"]`),
    ].filter(Boolean);

    sections.forEach((section) => {
      const info = section.querySelector(".zone-header p");
      const grid = section.querySelector(".pitch-grid");

      if (info) {
        info.textContent = formatZoneRange(pitches);
      }

      if (grid) {
        grid.innerHTML = pitches.map((pitch) => `<li>${pitch.number}</li>`).join("");
      }
    });

    countLabels.forEach((freeCountLabel) => {
      freeCountLabel.classList.remove("is-good", "is-low", "is-full", "is-loading");
      if (pitches.length === 0) {
        freeCountLabel.classList.add("is-loading");
        freeCountLabel.textContent = t("Suche freie Plätze", "Searching free pitches");
        return;
      }
      const { state, text } = getZoneAvailability(pitches);
      freeCountLabel.classList.add(state);
      freeCountLabel.textContent = text;
    });
  });
};

const bindZoneHighlight = () => {
  document.querySelectorAll(".zone-plan").forEach((plan) => {
    const setActive = (zone) => {
      plan.querySelectorAll("[data-zone]").forEach((node) => {
        node.classList.toggle("is-active", Boolean(zone) && node.dataset.zone === zone);
      });
    };
    plan.querySelectorAll("[data-zone]").forEach((node) => {
      node.addEventListener("pointerenter", () => setActive(node.dataset.zone));
      node.addEventListener("pointerleave", () => setActive(null));
      node.addEventListener("focusin", () => setActive(node.dataset.zone));
      node.addEventListener("focusout", () => setActive(null));
    });
  });
};

const createPitchButton = (pitch, isReadonly) => {
  const button = document.createElement("button");
  const pitchLabel = formatPitchLabel(pitch.zone, pitch.number);
  const statusLabel =
    pitch.status === "reserved" ? "Reserviert" : pitch.status === "occupied" ? "Besetzt" : "Frei";

  button.type = "button";
  button.className = `pitch-button is-${pitch.status}`;
  button.textContent = String(pitch.number);
  button.dataset.pitchLabel = pitchLabel;
  button.dataset.status = pitch.status;
  button.title = statusLabel;
  button.setAttribute("aria-label", `${pitchLabel} - ${statusLabel}`);
  button.setAttribute("aria-pressed", "false");

  if (selectedBookingPitch?.dataset?.pitchLabel === pitchLabel) {
    button.classList.add("is-selected");
    button.setAttribute("aria-pressed", "true");
    selectedBookingPitch = button;
  }

  if (isReadonly) {
    button.classList.add("is-readonly");
    button.setAttribute("aria-disabled", "true");
    return button;
  }

  if (pitch.status !== "free") {
    button.disabled = true;
    button.setAttribute("aria-disabled", "true");
  } else {
    button.addEventListener("click", () => {
      if (editorState.active || editorState.justDragged) {
        editorState.justDragged = false;
        return;
      }
      setSelectedPitch(button);
      closePitchDetail();
      if (selectedBookingPitch === button) {
        scrollToBookingForm();
      }
    });
  }

  return button;
};

const scrollToBookingForm = () => {
  const form = document.querySelector("#booking-form");
  if (!form) {
    return;
  }
  window.setTimeout(() => scrollBelowHeader(form), 260);
};

const scrollBelowHeader = (element) => {
  const header = document.querySelector(".site-header");
  const headerBottom = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
  const top = window.scrollY + element.getBoundingClientRect().top - headerBottom - 12;
  window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
};

const ensureSelectedPitchStillAvailable = () => {
  if (!preferredPitchInput) {
    return;
  }

  const selectedLabel = String(preferredPitchInput.value || "").trim();

  if (!selectedLabel || /beliebiger Stellplatz/i.test(selectedLabel)) {
    return;
  }

  const matchingPitch = (bootstrapData.pitches || []).find((pitch) => formatPitchLabel(pitch.zone, pitch.number) === selectedLabel);

  if (matchingPitch && matchingPitch.status === "free") {
    return;
  }

  selectedBookingPitch = null;
  preferredPitchInput.value = "";
  if (pitchSelectionStatus) {
    pitchSelectionStatus.textContent = t("Noch kein Wunschstellplatz ausgewählt.", "No preferred pitch selected yet.");
  }
};

const buildFallbackPitchCanvas = (zone, pitchByNumber, isReadonly) => {
  const zoneMeta = normalizedZoneMeta[zone] || {};
  const canvas = document.createElement("div");
  canvas.className = "pitch-detail-canvas";

  const image = document.createElement("img");
  image.className = "pitch-detail-photo";
  image.src = zoneMeta.image || "";
  image.alt = `${getZoneDisplayName(zone)} Detailansicht`;
  canvas.appendChild(image);

  const overlay = document.createElement("div");
  overlay.className = "pitch-detail-overlay";

  getFallbackLayout(zone).forEach((layout) => {
    const pitch = pitchByNumber.get(String(layout.number));
    if (!pitch) {
      return;
    }

    const button = createPitchButton(pitch, isReadonly);
    button.classList.add("pitch-point");
    button.style.left = layout.left;
    button.style.top = layout.top;
    overlay.appendChild(button);
  });

  canvas.appendChild(overlay);
  return canvas;
};

const setSelectedPitch = (button) => {
  if (selectedBookingPitch) {
    selectedBookingPitch.classList.remove("is-selected");
    selectedBookingPitch.setAttribute("aria-pressed", "false");
  }

  if (selectedBookingPitch === button) {
    selectedBookingPitch = null;
    preferredPitchInput.value = "";
    pitchSelectionStatus.textContent = "Noch kein Wunschstellplatz ausgewählt.";
    updateBookingEstimate();
    return;
  }

  selectedBookingPitch = button;
  selectedBookingPitch.classList.add("is-selected");
  selectedBookingPitch.setAttribute("aria-pressed", "true");
  preferredPitchInput.value = button.dataset.pitchLabel || "";
  pitchSelectionStatus.textContent = `Ausgewählt: ${button.dataset.pitchLabel || ""}`;
  updateBookingEstimate();
};

const selectAnyPitchInZone = (zone) => {
  if (!preferredPitchInput || !pitchSelectionStatus) {
    return;
  }

  if (selectedBookingPitch) {
    selectedBookingPitch.classList.remove("is-selected");
    selectedBookingPitch.setAttribute("aria-pressed", "false");
    selectedBookingPitch = null;
  }

  preferredPitchInput.value = `${getZoneDisplayName(zone)}, beliebiger Stellplatz`;
  pitchSelectionStatus.textContent = `Ausgewählt: ${preferredPitchInput.value}`;
  updateBookingEstimate();
  closePitchDetail();
  scrollToBookingForm();
};

// ─── Zoom-Lageplan ──────────────────────────────────────────────────────────
// Luftbild: basemap.at Orthofoto (CC BY 4.0), Koordinatenrahmen 1028 x 552.
// Alle Zonen-Ausschnitte haben dasselbe Seitenverhältnis wie die Übersicht,
// damit die Karte beim Zoomen ihre Höhe behält.
const ZONE_MAP_SIZE = { width: 1028, height: 552 };
const ZONE_MAP_BOXES = {
  wiese1: { x: 402.7, y: 42.0, w: 283.0, h: 152.0 },
  wiese2: { x: 46.7, y: 229.2, w: 386.9, h: 207.8 },
  wiese3: { x: 29.1, y: 51.3, w: 360.8, h: 193.7 },
  see: { x: 632.5, y: 310.7, w: 341.3, h: 183.3 },
};
const ZONE_MAP_POLYGONS = {
  wiese1: "470,80 477,72 516,71 526,71 572,72 581,77 592,120 580,164 572,171 556,178 518,180 477,171 470,164",
  wiese2: "195,269 202,261 270,261 278,269 278,295 278,328 274,384 258,423 226,423 200,384 195,328",
  wiese3: "166,102 174,94 223,92 242,121 249,158 242,228 202,231 170,166 166,112",
  see: "677,388 683,347 690,340 701,340 905,352 916,400 920,475 870,480 700,458 677,398",
};

const getPitchLayout = (zone, pitches) => {
  reconcilePitchTemplateWithPitches(zone, pitches);
  const template = getPitchTemplate(zone);
  const points = template ? Array.from(template.content.querySelectorAll("[data-pitch-number]")) : [];
  if (points.length > 0) {
    return points.map((point) => ({
      number: String(point.dataset.pitchNumber || "").trim(),
      left: point.style.left,
      top: point.style.top,
    }));
  }
  return getFallbackLayout(zone).map((layout) => ({ ...layout, number: String(layout.number) }));
};

const getZoneMap = () => document.querySelector("[data-zone-map]");
const getZoneToolbar = (map) => (map.closest(".zone-map-column") || map).querySelector(".zone-map-toolbar");

const createZoomPitchButton = (pitch, isReadonly) => {
  const button = createPitchButton(pitch, isReadonly);
  if (isReadonly && pitch.status === "free") {
    // Lageplan: freier Platz führt direkt zur Buchung mit vorausgewähltem Platz.
    button.classList.remove("is-readonly");
    button.removeAttribute("aria-disabled");
    button.title = t("Diesen Platz anfragen", "Request this pitch");
    button.addEventListener("click", () => {
      if (editorState.active) {
        return;
      }
      window.location.href = `./buchen.html?platz=${encodeURIComponent(button.dataset.pitchLabel || "")}`;
    });
  }
  return button;
};

const renderZoneLayer = (map, zone, { animate = true } = {}) => {
  const box = ZONE_MAP_BOXES[zone];
  const world = map.querySelector(".zone-map-world");
  if (!box || !world) {
    return;
  }
  const isReadonly = map.dataset.readonly === "true";
  const pitches = groupedPitches().get(zone) || [];
  const signature = `${currentLanguage}|${pitches.map((pitch) => `${pitch.number}:${pitch.status}`).join(",")}|${preferredPitchInput?.value || ""}`;

  let layer = world.querySelector(`.zone-detail-layer[data-zone="${zone}"]`);
  if (layer && layer.dataset.signature === signature) {
    return;
  }

  if (!layer) {
    layer = document.createElement("div");
    layer.className = "zone-detail-layer";
    layer.dataset.zone = zone;
    layer.style.left = `${(box.x / ZONE_MAP_SIZE.width) * 100}%`;
    layer.style.top = `${(box.y / ZONE_MAP_SIZE.height) * 100}%`;
    layer.style.width = `${(box.w / ZONE_MAP_SIZE.width) * 100}%`;
    layer.style.height = `${(box.h / ZONE_MAP_SIZE.height) * 100}%`;
    const image = document.createElement("img");
    image.className = "zone-detail-photo";
    image.src = normalizedZoneMeta[zone]?.image || "";
    image.alt = "";
    layer.appendChild(image);
    const outline = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    outline.setAttribute("class", "zone-detail-outline");
    outline.setAttribute("viewBox", `${box.x} ${box.y} ${box.w} ${box.h}`);
    outline.setAttribute("preserveAspectRatio", "none");
    outline.setAttribute("aria-hidden", "true");
    const points = ZONE_MAP_POLYGONS[zone] || "";
    const dim = document.createElementNS("http://www.w3.org/2000/svg", "path");
    dim.setAttribute("class", "zone-detail-dim");
    dim.setAttribute("fill-rule", "evenodd");
    dim.setAttribute("d", `M${box.x} ${box.y}h${box.w}v${box.h}h${-box.w}Z M${points.trim().split(/\s+/).join(" L")}Z`);
    const shape = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    shape.setAttribute("points", points);
    outline.append(dim, shape);
    layer.appendChild(outline);
    const overlay = document.createElement("div");
    overlay.className = "zone-detail-points";
    layer.appendChild(overlay);
    world.appendChild(layer);
  }

  layer.dataset.signature = signature;
  layer.classList.toggle("is-static", !animate);
  layer.classList.toggle("is-dense", pitches.length > 16);
  const overlay = layer.querySelector(".zone-detail-points");
  overlay.innerHTML = "";
  const pitchByNumber = new Map(pitches.map((pitch) => [String(pitch.number), pitch]));
  getPitchLayout(zone, pitches).forEach((layout, index) => {
    const pitch = pitchByNumber.get(layout.number);
    if (!pitch) {
      return;
    }
    const button = createZoomPitchButton(pitch, isReadonly);
    button.classList.add("zone-pitch");
    button.style.left = layout.left;
    button.style.top = layout.top;
    button.style.setProperty("--i", String(index));
    overlay.appendChild(button);
  });
};

const updateZoneToolbar = (map, zone) => {
  const toolbar = getZoneToolbar(map);
  if (!toolbar) {
    return;
  }
  const pitches = groupedPitches().get(zone) || [];
  const title = toolbar.querySelector("[data-zone-toolbar-title]");
  const count = toolbar.querySelector("[data-zone-toolbar-count]");
  const anyButton = toolbar.querySelector("[data-zone-any]");
  if (title) {
    title.textContent = getZoneDisplayName(zone);
  }
  if (count) {
    const { state, text } = getZoneAvailability(pitches.length ? pitches : [{ status: "occupied" }]);
    count.className = `availability-zone-count ${pitches.length ? state : "is-loading"}`;
    count.textContent = pitches.length ? text : t("Suche freie Plätze", "Searching free pitches");
  }
  if (anyButton) {
    anyButton.hidden = map.dataset.readonly === "true";
    anyButton.textContent = t("Beliebiger Platz hier", "Any pitch here");
  }
};

// Übersicht: Auf schmalen Bildschirmen ist die Karte höher als das Luftbild
// (siehe CSS). Dann wird das Bild auf die Kartenhöhe vergrößert und auf den
// Campingplatz zentriert.
const ZONE_MAP_FOCUS_X = 545;
const getOverviewTransform = (map) => {
  const width = map.clientWidth;
  const height = map.clientHeight;
  const ratio = width / ZONE_MAP_SIZE.width;
  const worldHeight = ZONE_MAP_SIZE.height * ratio;
  if (!width || height <= worldHeight + 1) {
    return { scale: 1, x: 0, y: 0 };
  }
  const scale = height / worldHeight;
  const x = Math.min(0, Math.max(width - width * scale, width / 2 - ZONE_MAP_FOCUS_X * ratio * scale));
  return { scale, x, y: 0 };
};

const applyZoneOverview = (map, { instant = false } = {}) => {
  const world = map.querySelector(".zone-map-world");
  if (!world) {
    return;
  }
  const { scale, x, y } = getOverviewTransform(map);
  map.classList.toggle("is-instant", instant);
  world.style.setProperty("--zoom", String(scale));
  world.style.transform = scale === 1 ? "" : `translate(${x}px, ${y}px) scale(${scale})`;
};

const applyZoneZoom = (map, zone, { instant = false } = {}) => {
  const world = map.querySelector(".zone-map-world");
  const box = ZONE_MAP_BOXES[zone];
  if (!world || !box) {
    return;
  }
  // Ausschnitt füllt die Karte, die Kartenhöhe bleibt dabei unverändert.
  const width = map.clientWidth;
  const height = map.clientHeight;
  const ratio = width / ZONE_MAP_SIZE.width;
  const scale = Math.min(width / (box.w * ratio), height / (box.h * ratio));
  const translateX = width / 2 - (box.x + box.w / 2) * ratio * scale;
  const translateY = height / 2 - (box.y + box.h / 2) * ratio * scale;

  map.classList.toggle("is-instant", instant);
  world.style.setProperty("--zoom", String(scale));
  world.style.transform = `translate(${translateX}px, ${translateY}px) scale(${scale})`;
};

const zoomIntoZone = (map, zone) => {
  if (!ZONE_MAP_BOXES[zone]) {
    return;
  }
  map.dataset.activeZone = zone;
  renderZoneLayer(map, zone);
  updateZoneToolbar(map, zone);

  map.classList.remove("is-closing");
  map.classList.add("is-zoomed");
  map.querySelectorAll(".zone-detail-layer").forEach((layer) => {
    layer.classList.toggle("is-open", layer.dataset.zone === zone);
  });
  map.querySelectorAll(".zone-shape").forEach((shape) => {
    shape.classList.toggle("is-current", shape.dataset.zone === zone);
  });
  map.closest(".zone-map-column")?.classList.add("is-zoomed");
  applyZoneZoom(map, zone);

  const header = document.querySelector(".site-header");
  const headerBottom = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
  const column = map.closest(".zone-map-column") || map;
  const rect = column.getBoundingClientRect();
  if (rect.top < headerBottom || rect.top > window.innerHeight * 0.35) {
    scrollBelowHeader(column);
  }
};

const zoomOutZoneMap = (map) => {
  if (!map || !map.dataset.activeZone) {
    return;
  }
  const world = map.querySelector(".zone-map-world");
  delete map.dataset.activeZone;
  // Stellplätze sofort ausblenden, bevor der Zoom zurückläuft.
  map.classList.add("is-closing");
  map.classList.remove("is-zoomed", "is-instant");
  map.querySelectorAll(".zone-detail-layer, .zone-shape").forEach((node) => node.classList.remove("is-open", "is-current"));
  applyZoneOverview(map);
  map.closest(".zone-map-column")?.classList.remove("is-zoomed");
  window.setTimeout(() => {
    if (!map.dataset.activeZone) {
      map.classList.remove("is-closing");
    }
  }, 900);
};

const refreshZoneMap = () => {
  const map = getZoneMap();
  const zone = map?.dataset.activeZone;
  if (!map || !zone) {
    return;
  }
  renderZoneLayer(map, zone, { animate: false });
  updateZoneToolbar(map, zone);
};

const bindZoneMap = () => {
  const map = getZoneMap();
  if (!map) {
    return;
  }
  const toolbar = getZoneToolbar(map);
  toolbar?.querySelector("[data-zone-back]")?.addEventListener("click", () => zoomOutZoneMap(map));
  toolbar?.querySelector("[data-zone-any]")?.addEventListener("click", () => {
    if (map.dataset.activeZone) {
      selectAnyPitchInZone(map.dataset.activeZone);
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && map.dataset.activeZone && (!pitchDetailModal || pitchDetailModal.hidden)) {
      zoomOutZoneMap(map);
    }
  });
  let resizeFrame = 0;
  window.addEventListener("resize", () => {
    window.cancelAnimationFrame(resizeFrame);
    resizeFrame = window.requestAnimationFrame(() => {
      if (map.dataset.activeZone) {
        applyZoneZoom(map, map.dataset.activeZone, { instant: true });
      } else {
        applyZoneOverview(map, { instant: true });
      }
    });
  });
  applyZoneOverview(map, { instant: true });
};

const applyPitchFromQuery = () => {
  const label = new URLSearchParams(window.location.search).get("platz");
  if (!label || !preferredPitchInput || !pitchSelectionStatus) {
    return;
  }
  const pitch = (bootstrapData.pitches || []).find((entry) => formatPitchLabel(entry.zone, entry.number) === label);
  if (!pitch || pitch.status !== "free") {
    return;
  }
  const button = createPitchButton(pitch, false);
  setSelectedPitch(button);
  refreshZoneMap();
  scrollToBookingForm();
};

const closePitchDetail = () => {
  if (!pitchDetailModal) {
    return;
  }

  activeDetailZone = null;
  activeDetailReadonly = false;
  pitchDetailModal.hidden = true;
  document.body.style.overflow = "";
  updatePitchDetailEditorUi();
};

const openPitchDetail = (zone, isReadonly) => {
  if (!pitchDetailModal || !pitchDetailMap) {
    return;
  }

  const groups = groupedPitches();
  const isEditing = Boolean(editorState.active && editorState.adminPitches);
  const pitches = isEditing ? getEditorZonePitches(zone) : groups.get(zone) || [];
  const pitchByNumber = new Map(pitches.map((pitch) => [String(pitch.number), pitch]));
  const zoneMeta = normalizedZoneMeta[zone] || {};
  reconcilePitchTemplateWithPitches(zone, pitches);
  const template = getPitchTemplate(zone);
  const templateHasContent = Boolean(template?.content?.querySelector("[data-pitch-number]"));

  activeDetailZone = zone;
  activeDetailReadonly = isReadonly;
  pitchDetailModal.hidden = false;
  document.body.style.overflow = "hidden";
  pitchDetailTitle.textContent = zoneMeta.title || "Stellplätze";
  pitchDetailSubtitle.textContent = pitches.length > 0 ? formatZoneRange(pitches) : zoneMeta.subtitle || "Bereich";
  pitchDetailMap.className = `pitch-detail-map is-zone-${zone}`;
  pitchDetailMap.innerHTML = "";

  const tabs = document.createElement("div");
  tabs.className = "pitch-detail-tabs";
  tabs.setAttribute("role", "tablist");
  tabs.setAttribute("aria-label", t("Zone wählen", "Choose zone"));
  ["wiese1", "wiese2", "wiese3", "see"].forEach((tabZone) => {
    const tabPitches = groups.get(tabZone) || [];
    if (tabPitches.length === 0) {
      return;
    }
    const { freeCount, state } = getZoneAvailability(tabPitches);
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = `pitch-detail-tab ${state}`;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", String(tabZone === zone));
    tab.classList.toggle("is-active", tabZone === zone);
    const tabName = document.createElement("span");
    tabName.textContent = getZoneDisplayName(tabZone);
    const tabCount = document.createElement("small");
    tabCount.textContent = `${freeCount} ${t("frei", "free")}`;
    tab.append(tabName, tabCount);
    tab.addEventListener("click", () => {
      if (tabZone !== activeDetailZone) {
        openPitchDetail(tabZone, isReadonly);
      }
    });
    tabs.appendChild(tab);
  });
  pitchDetailMap.appendChild(tabs);

  const stats = document.createElement("div");
  stats.className = "pitch-detail-stats";
  [
    { status: "free", label: t("Frei", "Free") },
    { status: "reserved", label: t("Reserviert", "Reserved") },
    { status: "occupied", label: t("Besetzt", "Occupied") },
  ].forEach(({ status, label }) => {
    const chip = document.createElement("span");
    chip.className = `status-chip ${status}`;
    chip.textContent = `${pitches.filter((pitch) => pitch.status === status).length} ${label}`;
    stats.appendChild(chip);
  });
  pitchDetailMap.appendChild(stats);

  if (isEditing) {
    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.className = "pitch-any-button pitch-add-button";
    addButton.dataset.editorUi = "";
    addButton.textContent = "+ Stellplatz";
    addButton.addEventListener("click", () => openPitchEditorPanel(zone, null));
    pitchDetailMap.appendChild(addButton);
  } else if (!isReadonly) {
    const anyPitchButton = document.createElement("button");
    anyPitchButton.type = "button";
    anyPitchButton.className = "pitch-any-button";
    anyPitchButton.textContent = `${getZoneDisplayName(zone)}, beliebiger Stellplatz`;
    anyPitchButton.addEventListener("click", () => selectAnyPitchInZone(zone));
    pitchDetailMap.appendChild(anyPitchButton);
  }

  if (templateHasContent) {
    const fragment = template.content.cloneNode(true);
    fragment.querySelectorAll("[data-pitch-number]").forEach((point) => {
      const pitch = pitchByNumber.get(point.dataset.pitchNumber);

      if (!pitch) {
        point.remove();
        return;
      }

      const button = isEditing ? createEditorPitchButton(pitch) : createPitchButton(pitch, isReadonly);
      button.classList.add("pitch-point");
      button.style.left = point.style.left;
      button.style.top = point.style.top;
      point.replaceWith(button);
    });

    pitchDetailMap.appendChild(fragment);
  } else {
    pitchDetailMap.appendChild(buildFallbackPitchCanvas(zone, pitchByNumber, isReadonly));
  }

  if (editorState.active) {
    bindPitchDrag();
  }
  updatePitchDetailEditorUi();
};

const updateContactLinks = () => {
  const phone = bootstrapData.settings.bookingPhone || defaultBootstrap.settings.bookingPhone;
  const email = bootstrapData.settings.bookingRecipientEmail || defaultBootstrap.settings.bookingRecipientEmail;

  document.querySelectorAll('a[href^="tel:"]').forEach((link) => {
    link.href = toTelHref(phone);
    link.textContent = phone;
  });

  document.querySelectorAll('a[href^="mailto:"]').forEach((link) => {
    link.href = `mailto:${email}`;
    if (!link.classList.contains("button")) {
      link.textContent = email;
    }
  });
};

const loadBootstrap = async () => {
  try {
    const range = getSelectedAvailabilityRange();
    const url = new URL("/api/public/bootstrap", window.location.origin);

    if (range.valid) {
      url.searchParams.set("arrival", range.arrival);
      url.searchParams.set("departure", range.departure);
    }

    const response = await fetch(`${url.pathname}${url.search}`);

    if (!response.ok) {
      return;
    }

    const data = await response.json();
    bootstrapData = {
      settings: {
        ...defaultBootstrap.settings,
        ...(data.settings || {}),
      },
      prices: Array.isArray(data.prices) && data.prices.length > 0 ? data.prices : defaultBootstrap.prices,
      pitches: Array.isArray(data.pitches) && data.pitches.length > 0 ? data.pitches : defaultBootstrap.pitches,
    };
  } catch (_error) {
    bootstrapData = structuredClone(defaultBootstrap);
  }
};

const refreshPublicData = async ({ showLoading = true } = {}) => {
  let unchanged = false;
  if (showLoading) {
    setAvailabilityLoading(true);
  }

  try {
    await loadBootstrap();
    // Hintergrund-Aktualisierung ohne Änderung: nichts neu zeichnen. Verhindert
    // Flackern, verlorenen Fokus und das Zurücksetzen der Detailansicht.
    const signature = JSON.stringify(bootstrapData);
    if (!showLoading && signature === lastRenderedBootstrapSignature) {
      unchanged = true;
      return;
    }
    lastRenderedBootstrapSignature = signature;
    ensureSelectedPitchStillAvailable();
    updateContactLinks();
    renderSitePlan();
    updateAvailabilityCalendarSummary();
    renderPricingTable();
    renderBookingPitchOptions();
    updateBookingEstimate();

    if (activeDetailZone && pitchDetailModal && !pitchDetailModal.hidden && !document.querySelector(".pitch-editor-panel") && !editorState.drag) {
      openPitchDetail(activeDetailZone, activeDetailReadonly);
    }
    refreshZoneMap();
  } finally {
    if (!unchanged) {
      setAvailabilityLoading(false);
    }
    if (!unchanged && availabilityCalendarStatus) {
      availabilityCalendarStatus.textContent = getSelectedAvailabilityRange().valid
        ? t("Freie Plätze aktualisiert", "Free pitches updated")
        : t("Bitte Reisezeitraum wählen", "Please choose travel dates");
    }
  }
};

const submitBooking = async () => {
  const data = new FormData(bookingForm);
  const payload = {
    name: data.get("name"),
    street: data.get("street"),
    city: data.get("city"),
    country: data.get("country"),
    email: data.get("email"),
    phone: data.get("phone"),
    arrival: data.get("arrival"),
    departure: data.get("departure"),
    preferredPitch: data.get("preferredPitch"),
    extras: getSelectedExtras(),
    adults: Number(data.get("adults") || 0),
    children: Number(data.get("children") || 0),
    childrenAge: data.get("childrenAge"),
    estimatedTotal: data.get("estimatedTotal"),
    message: data.get("message"),
    website: data.get("website") || "",
    lang: currentLanguage,
  };

  const response = await fetch("/api/public/bookings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(result.error || "Die Anfrage konnte nicht gesendet werden.");
    error.status = response.status;
    throw error;
  }

  return result;
};

const submitContactRequest = async () => {
  const data = new FormData(contactForm);
  const payload = {
    name: data.get("name"),
    email: data.get("email"),
    phone: data.get("phone"),
    subject: data.get("subject"),
    message: data.get("message"),
    website: data.get("website") || "",
    lang: currentLanguage,
  };

  const response = await fetch("/api/public/contact", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.error || "Die Nachricht konnte nicht gesendet werden.");
  }

  return result;
};

// Preis-Editor (gemeinsam mit der App) nur bei Bedarf laden
let publicPriceEditor = null;
const loadScriptOnce = (src, ready) => new Promise((resolve, reject) => {
  if (ready()) {
    resolve();
    return;
  }
  const script = document.createElement("script");
  script.src = src;
  script.onload = () => (ready() ? resolve() : reject(new Error(`${src} nicht geladen`)));
  script.onerror = () => reject(new Error(`${src} nicht erreichbar`));
  document.head.appendChild(script);
});

const publicApi = async (url, options = {}) => {
  let response;
  try {
    response = await fetch(url, {
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch (_error) {
    throw new Error("Server nicht erreichbar. Bitte Internetverbindung prüfen und erneut versuchen.");
  }
  const isJson = (response.headers.get("content-type") || "").includes("application/json");
  const data = isJson ? await response.json() : null;

  if (!response.ok) {
    const error = new Error((data && data.error) || "Anfrage fehlgeschlagen.");
    error.status = response.status;
    throw error;
  }

  return data;
};

const editorState = {
  session: null,
  active: false,
  currentTarget: null,
  currentLinkTarget: null,
  inquiries: [],
  drag: null,
  justDragged: false,
  adminPitches: null,
  panelOpen: false,
  // Ungespeicherte Änderungen (nur Abweichungen, Schlüssel aus data-c / data-c-img / data-c-bg)
  pending: { texts: {}, images: {}, pitchPositions: {} },
};

const pendingChangeCount = () =>
  Object.keys(editorState.pending.texts).length +
  Object.keys(editorState.pending.images).length +
  Object.values(editorState.pending.pitchPositions).reduce((sum, zone) => sum + Object.keys(zone).length, 0);

const updateSaveButtonState = () => {
  const button = document.querySelector("#site-editor-save");
  if (!button) return;
  const count = pendingChangeCount();
  button.textContent = count ? `Änderungen speichern (${count})` : "Keine Änderungen";
  button.disabled = count === 0;
  const barSave = document.querySelector("#editor-bar-save");
  if (barSave) barSave.disabled = count === 0;
  const barCount = document.querySelector("#editor-bar-count");
  if (barCount) barCount.textContent = count ? `${count} ungespeichert` : "";
};

window.addEventListener("beforeunload", (event) => {
  if (pendingChangeCount() > 0) {
    event.preventDefault();
    event.returnValue = "";
  }
});

const AUTH_CACHE_KEY = "siteEditorHasSession";
const AUTH_CACHE_EMAIL_KEY = "siteEditorUserEmail";

const pageSlugFromPath = () => {
  const file = window.location.pathname.split("/").pop() || "index.html";
  const map = {
    "": "index",
    "index.html": "index",
    "campingplatz.html": "campingplatz",
    "lageplan.html": "lageplan",
    "erlebnisse.html": "erlebnisse",
    "preise.html": "preise",
    "buchen.html": "buchen",
    "anreise.html": "anreise",
    "impressum.html": "impressum",
  };
  return map[file] || "index";
};

const STATIC_TRANSLATIONS = {
  common: [
    { selector: ".nav-toggle", text: "Menu" },
    { selector: '.site-nav a[href="./index.html"]', text: "Home" },
    { selector: '.site-nav a[href="./campingplatz.html"]', text: "Campsite" },
    { selector: '.site-nav a[href="./erlebnisse.html"]', text: "Activities" },
    { selector: '.site-nav a[href="./preise.html"]', text: "Prices" },
    { selector: '.site-nav a[href="./buchen.html"]:not(.nav-cta)', text: "Book" },
    { selector: '.site-nav a[href="./anreise.html"]', text: "Directions" },
    { selector: ".nav-cta", text: "Book now" },
    { selector: ".footer-brand .eyebrow", text: "Contact" },
    { selector: ".footer-links a[href=\"./campingplatz.html\"]", text: "Campsite" },
    { selector: ".footer-links a[href=\"./erlebnisse.html\"]", text: "Activities" },
    { selector: ".footer-links a[href=\"./preise.html\"]", text: "Prices" },
    { selector: ".footer-links a[href=\"./buchen.html\"]", text: "Book" },
    { selector: ".footer-links a[href=\"./anreise.html\"]", text: "Directions" },
    { selector: ".footer-links a[href=\"./impressum.html\"]", text: "Legal notice" },
  ],
  index: [
    { selector: "title", text: "Hiasen Hof at Lake Thiersee" },
    { selector: 'meta[name="description"]', attr: "content", text: "Camping at Lake Thiersee with clear information on campsite, activities, prices, booking and directions." },
    { selector: ".hero-home-copy .eyebrow", text: "Family-run. Right by the lake. Open all year." },
    { selector: ".hero-home-copy p:not(.eyebrow)", text: "Direct lake access, a family-run campsite in Thiersee and all key information clearly organised on dedicated pages." },
    { selector: ".hero-actions .button-primary", text: "Start booking request" },
    { selector: ".hero-actions .button-secondary", text: "View activities" },
    { selector: ".intro-band .eyebrow", text: "Quick overview" },
    { selector: ".intro-band h2", text: "The most important areas at a glance" },
    { selector: ".intro-band .section-heading p:last-child", text: "All key topics are bundled here so guests can quickly find the right page for their stay, prices, requests and directions." },
    { selector: ".overview-embed-card:nth-of-type(1) h3", text: "3D view campsite" },
    { selector: ".overview-embed-card:nth-of-type(2) h3", text: "3D view lake pitches" },
    { selector: ".overview-embed-card:nth-of-type(1) iframe", attr: "title", text: "3D view campsite" },
    { selector: ".overview-embed-card:nth-of-type(2) iframe", attr: "title", text: "3D view lake pitches" },
  ],
  campingplatz: [
    { selector: "title", text: "Campsite | Hiasen Hof at Lake Thiersee" },
    { selector: 'meta[name="description"]', attr: "content", text: "All important information about the Hiasen Hof campsite at Lake Thiersee." },
    { selector: ".page-hero .eyebrow", text: "Campsite" },
    { selector: ".page-hero h1", text: "Campsite" },
    { selector: ".page-hero p", text: "All important information about arrival, facilities, lake access, canteen and reservations." },
    { selector: ".section-heading .eyebrow", text: "On site" },
    { selector: ".section-heading h2", text: "Easy to reach and located directly at Lake Thiersee" },
    { selector: ".section-heading p", text: "You can reach the campsite easily via Kufstein or via the Bavarian border when arriving through Bayrischzell." },
    { selector: ".immersive-copy .panel-label", text: "Right on site" },
    { selector: ".immersive-copy h3", text: "Camping at Lake Thiersee" },
    { selector: ".immersive-copy p", text: "Our site combines direct lake access, practical facilities and a relaxed atmosphere with short distances on site." },
    { selector: ".utility-card:nth-of-type(1) h3", text: "Facilities" },
    { selector: ".utility-card:nth-of-type(1) p", text: "Our campsite offers sanitary facilities, a washing machine and dryer, power connections, a waste separation station, a chemical toilet, night lighting, a telephone booth and a playground for children." },
    { selector: ".utility-card:nth-of-type(2) h3", text: "Lake access" },
    { selector: ".utility-card:nth-of-type(2) p", text: "There is direct access to the lake. Please note: a bathing pass is required for the lawn directly by the lake. Of course this is not required for relaxing on your reserved pitch. A seasonal pass is available from our canteen." },
    { selector: ".utility-card:nth-of-type(3) h3", text: "Canteen" },
    { selector: ".utility-card:nth-of-type(3) p", text: "In high season, our canteen is open daily from 10:00 and is always a great place to enjoy a refreshment, have a snack or cool down with a delicious ice cream." },
    { selector: ".utility-card:nth-of-type(4) h3", text: "Barbecuing" },
    { selector: ".utility-card:nth-of-type(4) p", text: "Since 15.04.22, only gas or electric barbecues are permitted on campsites in Tyrol. Gas barbecues require an inspection of valves and connections at least every two years. Charcoal and open-fire barbecuing are no longer allowed." },
    { selector: ".info-strip > div:nth-of-type(1) strong", text: "Reservation" },
    { selector: ".info-strip > div:nth-of-type(1) span", text: "In high season, please reserve if possible via info@hiasenhof-thiersee.at. You are welcome to mention your preferred pitch and we will do our best to reserve it for you." },
    { selector: ".info-strip > div:nth-of-type(2) strong", text: "Payment" },
    { selector: ".info-strip > div:nth-of-type(2) span", text: "Please always settle your bill on arrival or one day before departure by 18:00 at the latest." },
    { selector: ".info-strip > div:nth-of-type(3) strong", text: "Arrival / Departure" },
    { selector: ".info-strip > div:nth-of-type(3) span", text: "Arrival from 10:00, departure until 10:00 during high season, which means July and August." },
  ],
  erlebnisse: [
    { selector: "title", text: "Activities | Hiasen Hof at Lake Thiersee" },
    { selector: 'meta[name="description"]', attr: "content", text: "Summer and winter activities as well as excursion destinations around Thiersee and Kufstein." },
    { selector: ".page-hero .eyebrow", text: "Activities" },
    { selector: ".page-hero h1", text: "Summer and winter equally well considered" },
    { selector: ".page-hero p", text: "Thiersee is the starting point for many sports and leisure activities. Everything is neatly organised by season here." },
    { selector: ".experiences .section-heading .eyebrow", text: "Thiersee and surroundings" },
    { selector: ".experiences .section-heading h2", text: "Experience worlds directly from the campsite" },
    { selector: ".experiences .section-heading p", text: "Between lake, mountains and Kufstein, spontaneous and planned excursions are equally easy to arrange." },
    { selector: '.season-panel [class="experience-card"]:nth-of-type(1) h3', text: "Beach and lake time" },
    { selector: '.season-panel [class="experience-card"]:nth-of-type(1) p', text: "From your pitch straight to the water, with short distances for relaxed days without logistical stress." },
    { selector: '.season-panel [class="experience-card"]:nth-of-type(2) h3', text: "Hiking and mountain scenery" },
    { selector: '.season-panel [class="experience-card"]:nth-of-type(2) p', text: "Many tours start directly around Thiersee and make the campsite an uncomplicated base camp." },
    { selector: '.season-panel [class="experience-card"]:nth-of-type(3) h3', text: "Kufstein as a day trip" },
    { selector: '.season-panel [class="experience-card"]:nth-of-type(3) p', text: "The old town, fortress, Riedel glassworks and a quick city stroll are all easy to reach." },
    { selector: '.season-panel .experience-card:nth-of-type(1) h3', text: "Open all year" },
    { selector: '.season-panel .experience-card:nth-of-type(1) p', text: "Summer and winter stays are both possible and make the campsite attractive even outside the main season." },
    { selector: '.season-panel .experience-card:nth-of-type(2) h3', text: "Quiet retreat" },
    { selector: '.season-panel .experience-card:nth-of-type(2) p', text: "When the lake and mountain scenery become more wintry, the campsite feels calm and reduced rather than hectic." },
    { selector: '.season-panel .experience-card:nth-of-type(3) h3', text: "Flexible excursions" },
    { selector: '.season-panel .experience-card:nth-of-type(3) p', text: "Even in the colder season, Kufstein and the Thiersee valley remain worthwhile destinations for small day plans." },
    { selector: '.link-groups ~ .section-heading h2, .utility-grid + * h2, section:last-of-type .section-heading h2', text: "Excursions, leisure parks, cultural sites and sports" },
    { selector: 'section:not(.experiences) .section-heading h2', text: "Excursions, leisure parks, cultural sites and sports" },
    { selector: 'section:not(.experiences) .section-heading p', text: "The official Hiasen Hof recommendations are now collected directly below as clickable links." },
    { selector: 'section:not(.experiences) .section-heading .eyebrow', text: "Links" },
  ],
  preise: [
    { selector: "title", text: "Prices | Hiasen Hof at Lake Thiersee" },
    { selector: 'meta[name="description"]', attr: "content", text: "Price overview of Hiasen Hof with daily rates and additional notes." },
    { selector: '.page-hero .eyebrow', text: "Prices" },
    { selector: '.page-hero h1', text: "All daily prices at a glance" },
    { selector: '.page-hero p', text: "The price overview is valid from 01.05.2025." },
    { selector: ".pricing-notes .note-card:nth-of-type(1) h3", text: "Additional notes" },
    { selector: ".pricing-notes .note-card:nth-of-type(1) li:nth-of-type(1)", text: "Lake pitches: plus EUR 2.00 per night, EUR 10.00 surcharge from one week" },
    { selector: ".pricing-notes .note-card:nth-of-type(1) li:nth-of-type(2)", text: "One night during the high season in July and August: plus EUR 2.00 per night" },
    { selector: ".pricing-notes .note-card:nth-of-type(1) li:nth-of-type(3)", text: "Children under 5 years are currently free according to the latest price information" },
    { selector: ".pricing-notes .note-card:nth-of-type(2) h3", text: "Free pitches" },
    { selector: ".pricing-notes .note-card:nth-of-type(2) p", text: "By phone at +43 664 885 305 24 or by email at mathias.mairhofer@gmail.com." },
    { selector: ".pricing-notes .note-card:nth-of-type(3) h3", text: "Downloads and seasonal camping" },
    { selector: ".pricing-notes .note-card:nth-of-type(3) p", text: "Download the site plan or request a waiting list and summer pitches by email." },
    { selector: ".pricing-notes .note-card:nth-of-type(3) a", text: "Download site plan" },
  ],
  buchen: [
    { selector: "title", text: "Book | Hiasen Hof at Lake Thiersee" },
    { selector: 'meta[name="description"]', attr: "content", text: "Prepare your booking request for Hiasen Hof online and send it internally." },
    { selector: '.page-hero .eyebrow', text: "Book" },
    { selector: '.page-hero h1', text: "Prepare your booking request directly" },
    { selector: '.page-hero p', text: "Choose your preferred free pitch, review the notes and send your request directly to Hiasen Hof. The booking only becomes binding once you receive a reply." },
    { selector: '#booking-plan-title', text: "Choose your free pitch directly" },
    { selector: '.booking-plan-header .eyebrow', text: "Preferred pitch" },
    { selector: '.booking-plan-card .booking-plan-header p:not(.eyebrow)', text: "White pitches are free and can be selected directly. Orange pitches are reserved and red pitches are currently occupied." },
    { selector: '#availability-calendar-title', text: "Choose arrival and departure" },
    { selector: '.availability-calendar-card .eyebrow', text: "Travel period" },
    { selector: '.status-chip.free', text: "Free" },
    { selector: '.status-chip.reserved', text: "Reserved" },
    { selector: '.status-chip.occupied', text: "Occupied" },
    { selector: '.availability-zone-action', text: "Open detail view" },
    { selector: '.pitch-detail-eyebrow', text: "Detail view" },
    { selector: '[data-detail-close]', text: "Close" },
    { selector: '[data-detail-close]', attr: "aria-label", text: "Close detail view" },
    { selector: '.booking-notes-grid .note-card:nth-of-type(1) h3', text: "Request notes" },
    { selector: '.booking-notes-grid .note-card:nth-of-type(1) li:nth-of-type(1)', text: "Please enter your details here." },
    { selector: '.booking-notes-grid .note-card:nth-of-type(1) li:nth-of-type(2)', text: "The booking only becomes valid after our reply." },
    { selector: '.booking-notes-grid .note-card:nth-of-type(1) li:nth-of-type(3)', text: "For same-day bookings please call us." },
    { selector: '.booking-notes-grid .note-card:nth-of-type(1) li:nth-of-type(4)', text: "For high season in July and August and for group bookings a deposit is required." },
    { selector: '.booking-notes-grid .note-card:nth-of-type(1) li:nth-of-type(5)', text: "Spontaneous arrivals without a deposit are always possible." },
    { selector: '.booking-notes-grid .note-card:nth-of-type(1) li:nth-of-type(6)', text: "For guests staying only one night during high season, no reservation is necessary." },
    { selector: '.booking-notes-grid .note-card:nth-of-type(2) h3', text: "Contact and reservation" },
    { selector: '.booking-notes-grid .note-card:nth-of-type(2) p:nth-of-type(1)', text: "Reservation and booking requests are stored directly via the form. In urgent cases, a phone call is of course also possible." },
    { selector: '.booking-inline-links a[href$="Lageplan_Hiasenhof.pdf"]', text: "Site map (PDF)" },
    { selector: '.price-estimate .eyebrow', text: "Price calculator" },
    { selector: '#price-estimate-title', text: "Estimated total price" },
    { selector: '.price-estimate-note', text: "Estimated value based on the current price page. Children are calculated here as 5 to 14 years old; children under 5 stay free according to the price information." },
    { selector: 'label:has(input[name="arrival"]) span', text: "Arrival date" },
    { selector: 'label:has(input[name="departure"]) span', text: "Departure date" },
    { selector: '.checkbox-group legend', text: "Pitch selection" },
    { selector: '#pitch-selection-status', text: "No preferred pitch selected yet." },
    { selector: '.booking-form .button-primary[type="submit"]', text: "Send request" },
  ],
  anreise: [
    { selector: "title", text: "Directions | Hiasen Hof at Lake Thiersee" },
    { selector: 'meta[name="description"]', attr: "content", text: "Address, map and arrival directions for Hiasen Hof at Lake Thiersee." },
    { selector: '.page-hero .eyebrow', text: "Directions" },
    { selector: '.page-hero h1', text: "Address, map and routes to the campsite" },
    { selector: '.page-hero p', text: "Address, map and arrival information are concentrated here on a dedicated page and prepared in a clearer way." },
    { selector: '.contact-card .button-primary', text: "Open in Google Maps" },
    { selector: '.contact-form-card h3', text: "Contact form" },
    { selector: '.contact-form-card > p', text: "General questions can be sent directly here. The message is stored internally and is visible in the admin console." },
    { selector: '#contact-form label:has(input[name="subject"]) span', text: "Subject" },
    { selector: '#contact-form label:has(textarea[name="message"]) span', text: "Message" },
    { selector: '#contact-form .button-primary[type="submit"]', text: "Send message" },
    { selector: 'iframe[title="Karte Hiasen Hof"]', attr: "title", text: "Map Hiasen Hof" },
    { selector: '.faq-card:nth-of-type(1) h3', text: "Do I need a reservation?" },
    { selector: '.faq-card:nth-of-type(1) p', text: "During high season, making a reservation is recommended. For the same day, please call us." },
    { selector: '.faq-card:nth-of-type(2) h3', text: "How does booking work?" },
    { selector: '.faq-card:nth-of-type(2) p', text: "The request is sent, but it only becomes binding once you receive a reply from Hiasen Hof." },
  ],
  impressum: [
    { selector: "title", text: "Legal notice | Hiasen Hof at Lake Thiersee" },
    { selector: '.page-hero .eyebrow', text: "Legal notice" },
    { selector: '.page-hero h1', text: "Legal notice" },
    { selector: '.page-hero p', text: "Responsible for the content and legal information about the online offer." },
  ],
};

// Vom Admin gepflegte Texte (data-i18n-skip) nie automatisch übersetzen.
const isContentLocked = (element) =>
  Boolean(element.closest?.("[data-i18n-skip]") || element.querySelector?.("[data-i18n-skip]"));

const applyTextTranslation = (selector, value) => {
  const elements = document.querySelectorAll(selector);
  elements.forEach((element) => {
    if (isContentLocked(element)) {
      return;
    }
    if (!element.dataset.i18nOriginalText) {
      element.dataset.i18nOriginalText = element.textContent;
    }
    element.textContent = currentLanguage === "en" ? value : element.dataset.i18nOriginalText;
  });
};

// Dataset-Keys dürfen keinen Bindestrich + Kleinbuchstaben enthalten (z. B. aria-label)
const i18nAttrKey = (attribute) =>
  `i18nOriginalAttr${String(attribute).replace(/-([a-z])/g, (_m, c) => c.toUpperCase())}`;

const applyAttributeTranslation = (selector, attribute, value) => {
  const elements = document.querySelectorAll(selector);
  elements.forEach((element) => {
    const datasetKey = i18nAttrKey(attribute);
    if (!element.dataset[datasetKey]) {
      element.dataset[datasetKey] = element.getAttribute(attribute) || "";
    }
    element.setAttribute(attribute, currentLanguage === "en" ? value : element.dataset[datasetKey]);
  });
};

const applyStaticTranslations = () => {
  const page = pageSlugFromPath();
  [...(STATIC_TRANSLATIONS.common || []), ...(STATIC_TRANSLATIONS[page] || [])].forEach((entry) => {
    if (entry.attr) {
      applyAttributeTranslation(entry.selector, entry.attr, entry.text);
    } else {
      applyTextTranslation(entry.selector, entry.text);
    }
  });

  document.documentElement.lang = currentLanguage;
};

const applyExactTextTranslations = () => {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.parentElement || ["SCRIPT", "STYLE"].includes(node.parentElement.tagName)) {
        return NodeFilter.FILTER_REJECT;
      }
      if (node.parentElement.closest("[data-i18n-skip]")) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!originalTextNodeContent.has(node)) {
      originalTextNodeContent.set(node, node.textContent);
    }
    const original = originalTextNodeContent.get(node);
    const trimmed = String(original || "").trim();
    if (!trimmed || !TEXT_TRANSLATIONS[trimmed]) {
      node.textContent = original;
      continue;
    }
    const translated = TEXT_TRANSLATIONS[trimmed];
    node.textContent = currentLanguage === "en" ? String(original).replace(trimmed, translated) : original;
  }

  document.querySelectorAll("[placeholder], [alt], [title], meta[name='description'], iframe[title]").forEach((element) => {
    ["placeholder", "alt", "title", "content"].forEach((attribute) => {
      const currentValue = element.getAttribute(attribute);
      if (!currentValue) {
        return;
      }
      const datasetKey = i18nAttrKey(attribute);
      if (!element.dataset[datasetKey]) {
        element.dataset[datasetKey] = currentValue;
      }
      const original = element.dataset[datasetKey];
      element.setAttribute(attribute, currentLanguage === "en" ? ATTRIBUTE_TRANSLATIONS[original] || original : original);
    });
  });
};

const initLanguageSwitch = () => {
  const header = document.querySelector(".site-header");
  if (!header) {
    return;
  }

  // Der Server liefert den Umschalter normalerweise schon im HTML aus (kein Springen
  // des Headers). Nur als Rückfall wird er hier eingefügt.
  if (!header.querySelector(".language-switch")) {
    header.insertAdjacentHTML(
      "beforeend",
      `<div class="language-switch" aria-label="Sprache"><button type="button" class="language-switch-button" data-language="de">DE</button><button type="button" class="language-switch-button" data-language="en">EN</button></div>`,
    );
  }

  // Delegation statt Listener pro Button: funktioniert auch bei im Editor
  // gespeicherten Seiten, in denen der Umschalter bereits im HTML steht.
  if (!header.dataset.languageSwitchBound) {
    header.dataset.languageSwitchBound = "true";
    header.addEventListener("click", (event) => {
      const button = event.target.closest(".language-switch-button");
      if (button && button.dataset.language !== currentLanguage) {
        setLanguage(button.dataset.language, { reload: true });
      }
    });
  }

  syncLanguageButtons();
};

const updateLanguageLinks = () => {
  document.querySelectorAll('a[href$=".html"], a[href="./"], a[href="/"], .brand').forEach((link) => {
    const href = link.getAttribute("href");
    if (!href || href.startsWith("http") || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("#")) {
      return;
    }
    const url = new URL(href, window.location.href);
    if (currentLanguage === "en") {
      url.searchParams.set("lang", "en");
    } else {
      url.searchParams.delete("lang");
    }
    const nextHref = `${url.pathname.split("/").pop() || ""}${url.search}${url.hash}`;
    link.setAttribute("href", nextHref || "./");
  });
};

const applyLanguageState = () => {
  applyExactTextTranslations();
  applyStaticTranslations();
  renderPricingTable();
  renderSitePlan();
  renderBookingPitchOptions();
  updateBookingEstimate();
  updateContactLinks();
  updateLanguageLinks();
  syncLanguageButtons();
  syncNavLabels();
  placeNavIndicator();
};

const setLanguage = (language, { reload = false } = {}) => {
  const nextLanguage = language === "en" ? "en" : "de";
  currentLanguage = nextLanguage;
  localStorage.setItem(LANGUAGE_STORAGE_KEY, currentLanguage);
  const url = new URL(window.location.href);
  if (currentLanguage === "en") {
    url.searchParams.set("lang", "en");
  } else {
    url.searchParams.delete("lang");
  }
  if (reload) {
    window.location.href = `${url.pathname}${url.search}${url.hash}`;
    return;
  }
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  applyLanguageState();
};

const syncLanguageButtons = () => {
  document.querySelectorAll(".language-switch-button, .editor-language-button").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.language === currentLanguage);
  });
};

const getOverviewCardHref = (card) => {
  const href = card.dataset.href || card.querySelector("a[href]")?.getAttribute("href");
  if (!href) {
    return "";
  }
  // Sprache beibehalten (die Karten sind keine echten Links und werden von
  // updateLanguageLinks nicht erfasst).
  const url = new URL(href, window.location.href);
  if (currentLanguage === "en") {
    url.searchParams.set("lang", "en");
  }
  return url.href;
};

let overviewCardsBound = false;
const initOverviewCardLinks = () => {
  document.querySelectorAll(".overview-card").forEach((card) => {
    card.tabIndex = 0;
    card.setAttribute("role", "link");
  });
  if (overviewCardsBound) {
    return;
  }
  overviewCardsBound = true;
  const openCard = (card, newTab) => {
    const href = getOverviewCardHref(card);
    if (!href) {
      return;
    }
    if (newTab) {
      window.open(href, "_blank", "noopener");
    } else {
      window.location.href = href;
    }
  };
  document.addEventListener("click", (event) => {
    const card = event.target.closest(".overview-card");
    if (!card || document.body.classList.contains("is-editor-active") || event.target.closest("a, button, input, textarea, select")) {
      return;
    }
    openCard(card, event.ctrlKey || event.metaKey);
  });
  document.addEventListener("auxclick", (event) => {
    const card = event.target.closest(".overview-card");
    if (card && event.button === 1 && !document.body.classList.contains("is-editor-active")) {
      openCard(card, true);
    }
  });
  document.addEventListener("keydown", (event) => {
    const card = event.target.closest?.(".overview-card");
    if (card && event.target === card && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openCard(card, false);
    }
  });
};

// Parallaxe im Kopfbereich: Moderne Browser erledigen das per CSS
// (animation-timeline: scroll(), siehe styles.css) ohne JavaScript. Nur sonst
// (z. B. Firefox) wird hier pro Frame ein Fortschritt 0..1 gesetzt; bewegt
// wird ausschließlich per transform.
const initParallaxBanners = () => {
  const roots = Array.from(document.querySelectorAll(".hero-home, .page-hero"));
  if (!roots.length) return;
  if (window.CSS?.supports?.("animation-timeline: scroll()")) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  document.documentElement.classList.add("js-parallax");
  let framePending = false;
  let lastProgress = -1;
  const update = () => {
    framePending = false;
    const progress = Math.min(1, Math.max(0, window.scrollY / window.innerHeight));
    // Nach dem Kopfbereich nichts mehr anfassen
    if (progress === lastProgress) return;
    lastProgress = progress;
    roots.forEach((root) => root.style.setProperty("--hero-p", progress.toFixed(4)));
  };
  const schedule = () => {
    if (!framePending) {
      framePending = true;
      requestAnimationFrame(update);
    }
  };

  update();
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
};

// Runder Rahmen hinter dem aktiven Menüpunkt. Ein eigenes Element, damit beim
// Seitenwechsel nur der Rahmen gleitet und die Texte nicht überblenden.
const syncNavLabels = () => {
  nav?.querySelectorAll("a:not(.nav-cta)").forEach((link) => {
    link.dataset.label = link.textContent.trim();
  });
};

let placeNavIndicator = () => {};
const initNavIndicator = () => {
  if (!nav) {
    return;
  }
  let indicator = nav.querySelector(".nav-indicator");
  if (!indicator) {
    indicator = document.createElement("span");
    indicator.className = "nav-indicator";
    indicator.setAttribute("aria-hidden", "true");
    nav.prepend(indicator);
  }
  syncNavLabels();
  placeNavIndicator = () => {
    const active = nav.querySelector("a.is-active:not(.nav-cta)");
    if (!active) {
      nav.classList.remove("has-indicator");
      return;
    }
    indicator.style.width = `${active.offsetWidth}px`;
    indicator.style.height = `${active.offsetHeight}px`;
    indicator.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
    nav.classList.add("has-indicator");
  };
  placeNavIndicator();
  if ("ResizeObserver" in window) {
    new ResizeObserver(() => placeNavIndicator()).observe(nav);
  }
  document.fonts?.ready.then(() => placeNavIndicator());
};

// Seiten im Hintergrund vorladen, sobald der Mauszeiger auf einem Link verweilt
// (Chrome/Edge). Der Klick öffnet die Seite dann praktisch ohne Wartezeit.
const initSpeculativeLoading = () => {
  if (!HTMLScriptElement.supports?.("speculationrules") || document.querySelector('script[type="speculationrules"]')) {
    return;
  }
  const rules = document.createElement("script");
  rules.type = "speculationrules";
  rules.textContent = JSON.stringify({
    prerender: [
      {
        where: {
          and: [
            { href_matches: "/*" },
            { not: { href_matches: "/admin/*" } },
            { not: { href_matches: "/api/*" } },
            { not: { selector_matches: "[data-editor-ui] a, .site-editor a" } },
          ],
        },
        eagerness: "moderate",
      },
    ],
  });
  document.head.append(rules);
};

const initPageReadyState = () => {
  requestAnimationFrame(() => {
    document.body.classList.add("page-is-ready");
  });
};

const buildAdminInquiries = (adminData = {}) => {
  const bookings = Array.isArray(adminData.bookings) ? adminData.bookings : [];
  const contactRequests = Array.isArray(adminData.contactRequests) ? adminData.contactRequests : [];

  return [
    ...bookings.map((entry) => ({
      ...entry,
      inquiryType: "Buchungsanfrage",
      sourceType: "booking",
      title: entry.name || "Unbekannt",
      subtitle: entry.preferredPitch || "Reservierungsanfrage",
      detail: "",
    })),
    ...contactRequests.map((entry) => ({
      ...entry,
      inquiryType: "Kontaktanfrage",
      sourceType: "contact",
      title: entry.name || "Unbekannt",
      subtitle: entry.subject || "Allgemeine Anfrage",
      detail: "",
    })),
  ].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""), "de"));
};

// Editierbar ist, was die Vorlage markiert (siehe lib/content.js).
const collectEditableTargets = () =>
  Array.from(document.querySelectorAll("[data-c]")).filter(
    (element) => !element.matches(".link-list") && !element.closest("[data-editor-ui]"),
  );

const collectLinkEditableTargets = () => Array.from(document.querySelectorAll(".link-list[data-c]"));

const collectImageEditableTargets = () =>
  Array.from(document.querySelectorAll("[data-c-img], [data-c-bg]")).filter(
    (element) => !element.closest("[data-editor-ui]"),
  );

const editorHtml = `
  <div class="site-editor" data-editor-ui hidden>
    <button type="button" class="site-editor-toggle" id="site-editor-toggle">Admin</button>
    <div class="site-editor-panel" id="site-editor-panel" hidden>
      <form class="site-editor-login" id="site-editor-login">
        <strong>Website Login</strong>
        <input type="text" name="email" placeholder="Benutzername" autocomplete="username" required />
        <input type="password" name="password" placeholder="Passwort" autocomplete="current-password" required />
        <button type="submit">Anmelden</button>
        <p id="site-editor-login-status"></p>
      </form>
      <div class="site-editor-actions" id="site-editor-actions" hidden>
        <p id="site-editor-user"></p>
        <div class="editor-language-switch" id="site-editor-language-switch">
          <button type="button" class="editor-language-button" data-language="de">DE</button>
          <button type="button" class="editor-language-button" data-language="en">EN</button>
        </div>
        <button type="button" id="site-editor-enable">Edit-Modus</button>
        <button type="button" id="site-editor-save" disabled>Keine Änderungen</button>
        <button type="button" id="site-editor-prices">Preise bearbeiten</button>
        <button type="button" id="site-editor-contact-requests"><span data-button-label>Anfragen</span><span class="site-editor-badge" id="site-editor-contact-requests-badge" hidden>0</span></button>
        <button type="button" id="site-editor-settings">Einstellungen</button>
        <button type="button" id="site-editor-logout">Logout</button>
        <p id="site-editor-status"></p>
      </div>
    </div>
  </div>
  <div class="site-editor-modal" id="site-price-modal" data-editor-ui hidden>
    <div class="site-editor-modal-backdrop" data-price-close></div>
    <div class="site-editor-modal-dialog site-editor-modal-dialog-wide">
      <div class="site-editor-modal-header">
        <h3>Preise &amp; Regeln</h3>
        <button type="button" id="site-price-cancel" data-price-close>Schlie&szlig;en</button>
      </div>
      <div id="site-price-editor"><p>Lade Preise …</p></div>
    </div>
  </div>
  <div class="site-editor-modal" id="site-settings-modal" data-editor-ui hidden>
    <div class="site-editor-modal-backdrop" data-settings-close></div>
    <div class="site-editor-modal-dialog">
      <h3>Einstellungen</h3>
      <label class="site-editor-field">
        <span>Kontakt-E-Mail f&uuml;r Fu&szlig;zeile und Kontakt</span>
        <input type="email" id="site-settings-booking-email" placeholder="info@hiasenhof-thiersee.at" required />
      </label>
      <label class="site-editor-field">
        <span>Telefon f&uuml;r Fu&szlig;zeile und Kontakt</span>
        <input type="tel" id="site-settings-booking-phone" placeholder="+43 664 885 305 24" required />
      </label>
      <label class="site-editor-field">
        <span>Absendername f&uuml;r E-Mails</span>
        <input type="text" id="site-settings-sender-name" placeholder="Camping" required />
      </label>
      <div class="site-editor-settings-section">
        <h4>Admin-Passwort ändern</h4>
        <label class="site-editor-field">
          <span>Aktuelles Passwort</span>
          <input type="password" id="site-settings-current-password" autocomplete="current-password" />
          <small class="site-editor-field-error" id="site-settings-current-password-error" hidden></small>
        </label>
        <label class="site-editor-field">
          <span>Neues Passwort</span>
          <input type="password" id="site-settings-new-password" autocomplete="new-password" />
        </label>
        <label class="site-editor-field">
          <span>Neues Passwort wiederholen</span>
          <input type="password" id="site-settings-confirm-password" autocomplete="new-password" />
        </label>
        <button type="button" id="site-settings-change-password"><span data-button-label>Passwort ändern</span></button>
      </div>
      <p class="footer-note">Kontakt- und Buchungsanfragen werden intern gespeichert und sind in der Admin-Konsole sichtbar.</p>
      <div class="site-editor-modal-actions">
        <button type="button" id="site-settings-cancel" data-settings-close>Abbrechen</button>
        <button type="button" id="site-settings-save">Speichern</button>
      </div>
    </div>
  </div>
  <div class="site-editor-modal" id="site-contact-requests-modal" data-editor-ui hidden>
    <div class="site-editor-modal-backdrop" data-contact-requests-close></div>
    <div class="site-editor-modal-dialog site-editor-modal-dialog-wide">
      <h3>Anfragen</h3>
      <div class="site-contact-requests-list" id="site-contact-requests-list"></div>
      <div class="site-editor-modal-actions">
        <button type="button" id="site-contact-requests-close" data-contact-requests-close>Schlie&szlig;en</button>
      </div>
    </div>
  </div>
  <div class="site-editor-modal" id="site-links-modal" data-editor-ui hidden>
    <div class="site-editor-modal-backdrop" data-links-close></div>
    <div class="site-editor-modal-dialog site-editor-modal-dialog-wide">
      <h3>Links bearbeiten</h3>
      <div class="site-price-table" id="site-links-table"></div>
      <button type="button" id="site-links-add">Link hinzuf&uuml;gen</button>
      <div class="site-editor-modal-actions">
        <button type="button" id="site-links-cancel" data-links-close>Abbrechen</button>
        <button type="button" id="site-links-save">&Uuml;bernehmen</button>
      </div>
    </div>
  </div>
`;

const initPublicEditorShell = () => {
  document.body.insertAdjacentHTML("beforeend", editorHtml);
};

// ─── Edit-Modus: Hover-Rahmen + Bearbeiten direkt im Text ──────────────────
// Keine Buttons pro Element: Ein einziger Rahmen folgt der Maus und zeigt, was
// ein Klick bearbeitet. Texte werden an Ort und Stelle editiert (contenteditable),
// Bilder per Klick ausgetauscht. Ziele werden über elementsFromPoint gesucht,
// damit auch Bilder unter Overlays (z. B. Kopfbild hinter Text) erreichbar sind.

const TEXT_TARGET_SELECTOR = "[data-c]";
const IMAGE_TARGET_SELECTOR = "[data-c-img], [data-c-bg]";
const INTERACTIVE_SELECTOR = "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], svg";
const SINGLE_LINE_TAGS = new Set(["H1", "H2", "H3", "H4", "A", "STRONG", "SPAN"]);

const isEditorUiNode = (node) => Boolean(node?.closest?.("[data-editor-ui]"));

// Fläche des tatsächlichen Textes (nicht der ganzen Blockbreite), damit der
// Rahmen eng am Text sitzt und daneben das Kopfbild erreichbar bleibt.
const contentRect = (element) => {
  const range = document.createRange();
  range.selectNodeContents(element);
  const rect = range.getBoundingClientRect();
  return rect.width && rect.height ? rect : element.getBoundingClientRect();
};

const pointInRect = (x, y, rect, tolerance = 8) =>
  x >= rect.left - tolerance && x <= rect.right + tolerance && y >= rect.top - tolerance && y <= rect.bottom + tolerance;

const findEditTargetAt = (x, y) => {
  const stack = document.elementsFromPoint(x, y);
  for (const node of stack) {
    if (isEditorUiNode(node)) return null;
    const text = node.closest(TEXT_TARGET_SELECTOR);
    if (text && !text.closest(".pitch-template-store") && (text === editorState.editing?.element || pointInRect(x, y, contentRect(text)))) {
      return { kind: text.matches(".link-list") ? "links" : "text", element: text };
    }
    // Ein Bedien-Element (Stellplatz-Punkt, Karte, Navigation) liegt obenauf:
    // dann nichts bearbeiten, damit die Seite bedienbar bleibt.
    if (node.closest(INTERACTIVE_SELECTOR)) return null;
    const image = node.closest(IMAGE_TARGET_SELECTOR);
    if (image) return { kind: "image", element: image };
  }
  return null;
};

const ensureEditorChrome = () => {
  if (document.querySelector("#editor-hover-box")) return;
  document.body.insertAdjacentHTML(
    "beforeend",
    `
    <div class="editor-hover-box" id="editor-hover-box" data-editor-ui hidden><span class="editor-hover-label"></span></div>
    <div class="editor-bar" id="editor-bar" data-editor-ui hidden>
      <span class="editor-bar-hint">Edit-Modus · Text oder Bild anklicken</span>
      <span class="editor-bar-count" id="editor-bar-count"></span>
      <button type="button" class="editor-bar-save" id="editor-bar-save" disabled>Speichern</button>
      <button type="button" class="editor-bar-exit" id="editor-bar-exit">Beenden</button>
    </div>
    <div class="editor-toolbar" id="editor-toolbar" data-editor-ui hidden>
      <button type="button" data-cmd="bold" title="Fett"><strong>F</strong></button>
      <button type="button" data-cmd="italic" title="Kursiv"><em>K</em></button>
      <button type="button" data-cmd="link" title="Link">Link</button>
      <span class="editor-toolbar-sep" data-format-sep></span>
      <button type="button" data-cmd="reset" title="Text der Vorlage wiederherstellen">Standardtext</button>
      <button type="button" data-cmd="cancel">Abbrechen</button>
      <button type="button" data-cmd="done" class="is-primary">Fertig</button>
    </div>`,
  );
  document.querySelector("#editor-bar-save").addEventListener("click", () => {
    finishInlineEdit(true);
    saveContentChanges();
  });
  document.querySelector("#editor-bar-exit").addEventListener("click", () => {
    document.querySelector("#site-editor-enable")?.click();
  });
  const toolbar = document.querySelector("#editor-toolbar");
  // mousedown statt click: sonst verliert der Text die Markierung
  toolbar.addEventListener("mousedown", (event) => event.preventDefault());
  toolbar.addEventListener("click", (event) => {
    const button = event.target.closest("[data-cmd]");
    if (!button) return;
    const cmd = button.dataset.cmd;
    if (cmd === "bold" || cmd === "italic") document.execCommand(cmd);
    if (cmd === "link") {
      const url = window.prompt("Link-Adresse (https://…, mailto:…, tel:… oder ./seite.html):", "https://");
      if (url && url !== "https://") document.execCommand("createLink", false, url.trim());
    }
    if (cmd === "reset") resetInlineEdit();
    if (cmd === "cancel") finishInlineEdit(false);
    if (cmd === "done") finishInlineEdit(true);
  });
};

const positionBox = (box, element, padding = 6, useContent = false) => {
  const rect = useContent ? contentRect(element) : element.getBoundingClientRect();
  box.style.left = `${rect.left - padding}px`;
  box.style.top = `${rect.top - padding}px`;
  box.style.width = `${rect.width + padding * 2}px`;
  box.style.height = `${rect.height + padding * 2}px`;
};

const hideHoverBox = () => {
  const box = document.querySelector("#editor-hover-box");
  if (box) box.hidden = true;
  editorState.hoverTarget = null;
};

const showHoverBox = (target) => {
  const box = document.querySelector("#editor-hover-box");
  if (!box) return;
  if (!target || target.element === editorState.editing?.element) {
    hideHoverBox();
    return;
  }
  editorState.hoverTarget = target;
  box.hidden = false;
  box.classList.toggle("is-image", target.kind === "image");
  box.querySelector(".editor-hover-label").textContent =
    target.kind === "image" ? "Bild ändern" : target.kind === "links" ? "Links bearbeiten" : isListField(target.element) ? "Liste bearbeiten" : "Text bearbeiten";
  positionBox(box, target.element, target.kind === "image" ? 0 : 6, target.kind !== "image");
};

const positionToolbar = () => {
  const toolbar = document.querySelector("#editor-toolbar");
  const element = editorState.editing?.element;
  if (!toolbar || !element || toolbar.hidden) return;
  if (window.matchMedia("(max-width: 720px)").matches) {
    toolbar.style.left = "";
    toolbar.style.top = "";
    return;
  }
  const rect = contentRect(element);
  const height = toolbar.offsetHeight || 44;
  const top = rect.top - height - 12 > 70 ? rect.top - height - 12 : rect.bottom + 12;
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - toolbar.offsetWidth - 8));
  toolbar.style.left = `${left}px`;
  toolbar.style.top = `${top}px`;
};

const allowsFormatting = (element) => !/^(H[1-6]|A)$/.test(element.tagName);

const startInlineEdit = (element) => {
  finishInlineEdit(true);
  hideHoverBox();
  editorState.editing = { element, original: element.innerHTML };
  element.classList.add("editor-editing");
  element.setAttribute("contenteditable", "true");
  element.setAttribute("spellcheck", "true");
  const toolbar = document.querySelector("#editor-toolbar");
  const formatting = allowsFormatting(element);
  toolbar.querySelectorAll('[data-cmd="bold"], [data-cmd="italic"], [data-cmd="link"], [data-format-sep]').forEach((node) => {
    node.hidden = !formatting;
  });
  toolbar.hidden = false;
  element.focus();
  // Cursor ans Ende setzen
  const range = document.createRange();
  range.selectNodeContents(element);
  range.collapse(false);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  positionToolbar();
};

const readEditedValue = (element) => {
  if (isListField(element)) {
    let items = Array.from(element.querySelectorAll("li")).map((li) => li.innerHTML.trim());
    if (!items.length) {
      items = element.innerHTML.split(/<br\s*\/?>|<\/?div>|<\/?p>/i).map((item) => item.trim());
    }
    items = items.filter((item) => item.replace(/<[^>]+>|&nbsp;/g, "").trim());
    return { value: items, html: items.map((item) => `<li>${item}</li>`).join("") };
  }
  const html = element.innerHTML.replace(/(<br\s*\/?>\s*)+$/i, "").trim();
  return { value: html, html };
};

const finishInlineEdit = (commit) => {
  const editing = editorState.editing;
  if (!editing) return;
  const { element, original } = editing;
  editorState.editing = null;
  element.removeAttribute("contenteditable");
  element.removeAttribute("spellcheck");
  element.classList.remove("editor-editing");
  const toolbar = document.querySelector("#editor-toolbar");
  if (toolbar) toolbar.hidden = true;
  if (!commit) {
    element.innerHTML = original;
    return;
  }
  if (element.innerHTML.trim() === original.trim()) return;
  const { value, html } = readEditedValue(element);
  setPendingText(element.dataset.c, value, html);
};

const resetInlineEdit = () => {
  const editing = editorState.editing;
  if (!editing) return;
  const key = editing.element.dataset.c;
  finishInlineEdit(false);
  editorState.pending.texts[key] = null;
  document.querySelectorAll(`[data-c="${CSS.escape(key)}"]`).forEach((node) => node.classList.add("editor-changed"));
  updateSaveButtonState();
  setEditorStatusMessage("Standardtext wird nach dem Speichern wiederhergestellt.");
};

const onEditorPointerMove = (event) => {
  if (!editorState.active || event.pointerType === "touch") return;
  if (editorState.hoverFrame) return;
  editorState.hoverFrame = requestAnimationFrame(() => {
    editorState.hoverFrame = null;
    showHoverBox(findEditTargetAt(event.clientX, event.clientY));
  });
};

const onEditorClick = (event) => {
  if (!editorState.active || isEditorUiNode(event.target)) return;
  const editingElement = editorState.editing?.element;
  if (editingElement && editingElement.contains(event.target)) {
    // Im bearbeiteten Text: Cursor setzen, Links nicht öffnen
    if (event.target.closest("a")) event.preventDefault();
    return;
  }
  const target = findEditTargetAt(event.clientX, event.clientY);
  if (!target) {
    if (editingElement) finishInlineEdit(true);
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  if (target.kind === "text") startInlineEdit(target.element);
  else if (target.kind === "links") {
    finishInlineEdit(true);
    openLinksEditor(target.element);
  } else {
    finishInlineEdit(true);
    replaceVisual(target.element);
  }
};

const onEditorKeyDown = (event) => {
  const editing = editorState.editing;
  if (!editing) return;
  if (event.key === "Escape") {
    event.preventDefault();
    finishInlineEdit(false);
    return;
  }
  if (event.key === "Enter" && !isListField(editing.element) && (!event.shiftKey || SINGLE_LINE_TAGS.has(editing.element.tagName))) {
    event.preventDefault();
    finishInlineEdit(true);
  }
};

// Eingefügter Text immer ohne fremde Formatierung
const onEditorPaste = (event) => {
  if (!editorState.editing || !editorState.editing.element.contains(event.target)) return;
  event.preventDefault();
  const text = (event.clipboardData || window.clipboardData).getData("text/plain");
  document.execCommand("insertText", false, text.replace(/\s*\n\s*/g, " "));
};

const onEditorViewportChange = () => {
  if (editorState.hoverTarget) showHoverBox(editorState.hoverTarget);
  positionToolbar();
};

const addEditorPencils = () => {
  ensureEditorChrome();
  if (editorState.overlayBound) return;
  editorState.overlayBound = true;
  document.addEventListener("pointermove", onEditorPointerMove, { passive: true });
  document.addEventListener("click", onEditorClick, true);
  document.addEventListener("keydown", onEditorKeyDown, true);
  document.addEventListener("paste", onEditorPaste, true);
  window.addEventListener("scroll", onEditorViewportChange, { passive: true });
  window.addEventListener("resize", onEditorViewportChange);
  document.querySelector("#editor-bar").hidden = false;
  const panel = document.querySelector("#site-editor-panel");
  if (panel) panel.hidden = true;
  updateSaveButtonState();
};

const removeEditorPencils = () => {
  finishInlineEdit(true);
  hideHoverBox();
  if (!editorState.overlayBound) return;
  editorState.overlayBound = false;
  document.removeEventListener("pointermove", onEditorPointerMove);
  document.removeEventListener("click", onEditorClick, true);
  document.removeEventListener("keydown", onEditorKeyDown, true);
  document.removeEventListener("paste", onEditorPaste, true);
  window.removeEventListener("scroll", onEditorViewportChange);
  window.removeEventListener("resize", onEditorViewportChange);
  const bar = document.querySelector("#editor-bar");
  if (bar) bar.hidden = true;
};

const isListField = (element) => element.dataset.cType === "list";

// Änderung vormerken und auf alle Vorkommen auf der Seite anwenden (z. B. Fußzeile).
const setPendingText = (key, value, html) => {
  editorState.pending.texts[key] = value;
  document.querySelectorAll(`[data-c="${CSS.escape(key)}"]`).forEach((node) => {
    node.innerHTML = html;
    node.setAttribute("data-i18n-skip", "");
    node.classList.add("editor-changed");
  });
  updateSaveButtonState();
};

const renderLinksEditor = (element) => {
  const table = document.querySelector("#site-links-table");
  if (!table) {
    return;
  }

  const escapeValue = (value) => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const links = Array.from(element.querySelectorAll("a"));
  table.innerHTML = links
    .map(
      (link, index) => `
        <div class="site-price-row" data-link-row="${index}">
          <input type="text" data-link-label value="${escapeValue(String(link.textContent || "").trim())}" />
          <input type="url" data-link-url value="${escapeValue(String(link.getAttribute("href") || "").trim())}" />
          <button type="button" class="site-price-remove">L&ouml;schen</button>
        </div>
      `,
    )
    .join("");

  table.querySelectorAll(".site-price-remove").forEach((button) => {
    button.addEventListener("click", () => {
      button.closest("[data-link-row]").remove();
    });
  });
};

const openLinksEditor = (element) => {
  editorState.currentLinkTarget = element;
  renderLinksEditor(element);
  const modal = document.querySelector("#site-links-modal");
  if (modal) {
    modal.hidden = false;
  }
};

const closeLinksEditor = () => {
  editorState.currentLinkTarget = null;
  const modal = document.querySelector("#site-links-modal");
  if (modal) {
    modal.hidden = true;
  }
};

const saveLinksEditor = () => {
  if (!editorState.currentLinkTarget) {
    return;
  }

  const rows = Array.from(document.querySelectorAll("[data-link-row]"));
  const linksHtml = rows
    .map((row) => {
      const label = String(row.querySelector("[data-link-label]").value || "").trim();
      const url = String(row.querySelector("[data-link-url]").value || "").trim();
      if (!label || !url) {
        return "";
      }
      const esc = (value) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      return `<a href="${esc(url)}" target="_blank" rel="noreferrer">${esc(label)}</a>`;
    })
    .filter(Boolean)
    .join("\n");

  const key = editorState.currentLinkTarget.dataset.c;
  closeLinksEditor();
  setPendingText(key, linksHtml, linksHtml);
};

const uploadImageFile = async (file) => {
  const formData = new FormData();
  formData.append("image", file);
  let response;
  try {
    response = await fetch("/api/admin/upload-image", { method: "POST", body: formData, credentials: "same-origin" });
  } catch (_error) {
    throw new Error("Server nicht erreichbar.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Upload fehlgeschlagen.");
  }
  return data.url;
};

// Bild austauschen: hochladen, Vorschau setzen, Änderung vormerken.
const replaceVisual = (element) => {
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = "image/jpeg,image/png,image/webp,image/gif";
  picker.addEventListener("change", async () => {
    if (!picker.files || picker.files.length === 0) {
      return;
    }
    setEditorStatusMessage("Bild wird hochgeladen …");
    let url;
    try {
      url = await uploadImageFile(picker.files[0]);
    } catch (error) {
      setEditorStatusMessage(error.message);
      return;
    }

    if (element.matches("[data-c-img]")) {
      const key = element.dataset.cImg;
      editorState.pending.images[key] = url;
      element.src = url;
      element.classList.add("editor-changed");
      // Detailbilder liegen zusätzlich in <template>-Vorlagen
      document.querySelectorAll("template").forEach((template) => {
        template.content.querySelectorAll(`[data-c-img="${CSS.escape(key)}"]`).forEach((img) => {
          img.src = url;
        });
      });
    } else {
      let key = element.dataset.cBg;
      const fallback = element.dataset.cFallback;
      if (fallback && window.confirm("Dieses Bild als Kopfbild für ALLE Seiten verwenden?\n\nOK = alle Seiten · Abbrechen = nur diese Seite")) {
        editorState.pending.images[key] = null;
        key = fallback;
      }
      editorState.pending.images[key] = url;
      element.style.setProperty("--c-bg", `url("${url}")`);
      element.classList.add("editor-changed");
    }
    updateSaveButtonState();
    setEditorStatusMessage("Bild hochgeladen – zum Übernehmen „Änderungen speichern“.");
  });
  picker.click();
};

const ensurePitchDetailSaveButton = () => {
  if (!pitchDetailModal) {
    return null;
  }

  let button = document.querySelector("#pitch-detail-save");
  if (button) {
    return button;
  }

  const closeButton = pitchDetailModal.querySelector(".pitch-detail-close");
  if (!closeButton) {
    return null;
  }

  let actions = closeButton.closest(".pitch-detail-actions");
  if (!actions) {
    actions = document.createElement("div");
    actions.className = "pitch-detail-actions";
    closeButton.parentNode.insertBefore(actions, closeButton);
    actions.appendChild(closeButton);
  }

  button = document.createElement("button");
  button.type = "button";
  button.className = "pitch-detail-save";
  button.id = "pitch-detail-save";
  button.hidden = true;
  button.textContent = "Position speichern";
  actions.insertBefore(button, closeButton);
  return button;
};

const updatePitchDetailEditorUi = () => {
  const pitchDetailSaveButton = ensurePitchDetailSaveButton();
  if (!pitchDetailSaveButton) {
    return;
  }
  pitchDetailSaveButton.hidden = !(editorState.active && pitchDetailModal && !pitchDetailModal.hidden);
};

const syncActiveDetailPositionsToTemplate = (zone = activeDetailZone) => {
  if (!zone || !pitchDetailMap) {
    return;
  }

  const template = getPitchTemplate(zone);
  if (!template) {
    return;
  }

  pitchDetailMap.querySelectorAll(".pitch-detail-overlay .pitch-point").forEach((button) => {
    const pitchNumber = button.textContent.trim();
    const source = template.content.querySelector(`[data-pitch-number="${pitchNumber}"]`);
    if (!source) {
      return;
    }
    source.style.left = button.style.left;
    source.style.top = button.style.top;
  });
};

const saveContentChanges = async () => {
  if (pendingChangeCount() === 0) {
    return;
  }
  const button = document.querySelector("#site-editor-save");
  if (button) button.disabled = true;
  setEditorStatusMessage("Speichere …");
  try {
    await publicApi("/api/admin/content", {
      method: "PUT",
      body: JSON.stringify({ lang: currentLanguage, ...editorState.pending }),
    });
    const hadReset = Object.values(editorState.pending.texts).some((value) => value === null) ||
      Object.values(editorState.pending.images).some((value) => value === null);
    editorState.pending = { texts: {}, images: {}, pitchPositions: {} };
    document.querySelectorAll(".editor-changed").forEach((node) => node.classList.remove("editor-changed"));
    updateSaveButtonState();
    setEditorStatusMessage("Gespeichert. Die Änderungen sind sofort online.");
    if (hadReset) {
      window.location.reload();
    }
  } catch (error) {
    updateSaveButtonState();
    setEditorStatusMessage(`Nicht gespeichert: ${error.message}`);
  }
};

const buildBookingConfirmationMessage = (entry) =>
  `Vielen Dank für Ihre Buchung, hiermit bestätige ich Ihre Buchung vom Zeitraum "${formatDateOnlyDisplay(entry.arrival || "")}" bis "${formatDateOnlyDisplay(entry.departure || "")}"${entry.preferredPitch ? `, der Platz "${entry.preferredPitch}" wurde bereits für Sie reserviert.` : "."}`;

const buildBookingRejectionMessage = (entry) =>
  `Vielen Dank für Ihre Anfrage.${entry.arrival && entry.departure ? ` Leider müssen wir Ihnen mitteilen, dass wir Ihre Buchungsanfrage für den Zeitraum "${formatDateOnlyDisplay(entry.arrival)}" bis "${formatDateOnlyDisplay(entry.departure)}" nicht bestätigen können.` : " Leider können wir Ihrer Anfrage nicht entsprechen."} Wir hoffen, Sie zu einem anderen Zeitpunkt bei uns begrüßen zu dürfen.\n\nMit freundlichen Grüßen\nIhr Team vom Hiasen Hof`;

const renderContactRequests = () => {
  const list = document.querySelector("#site-contact-requests-list");
  if (!list) {
    return;
  }

  updateInquiryBadge();

  // Preserve open reply box state before re-render
  const openReplies = new Map();
  list.querySelectorAll(".site-contact-request-reply:not([hidden])").forEach((replyBox) => {
    const id = replyBox.id.replace("reply-", "");
    const textarea = list.querySelector(`[data-contact-request-reply-message="${id}"]`);
    openReplies.set(id, textarea ? textarea.value : "");
  });

  if (!editorState.inquiries || editorState.inquiries.length === 0) {
    list.innerHTML = '<p class="footer-note">Noch keine Anfragen vorhanden.</p>';
    return;
  }

  list.innerHTML = editorState.inquiries
    .map(
      (entry) => {
        // Für Buchungsanfragen: Datumszeile + Konflikt-Warnung berechnen
        const isBooking = entry.sourceType === "booking";
        const arrivalDisplay = isBooking && entry.arrival ? formatDateOnlyDisplay(entry.arrival) : "";
        const departureDisplay = isBooking && entry.departure ? formatDateOnlyDisplay(entry.departure) : "";
        const hasDates = arrivalDisplay && departureDisplay;

        // Prüfen ob der Wunschstellplatz laut aktuellen Daten bereits belegt/reserviert ist
        const matchingPitch = isBooking && entry.preferredPitch
          ? (bootstrapData.pitches || []).find(
              (pitch) => formatPitchLabel(pitch.zone, pitch.number) === entry.preferredPitch
            )
          : null;
        const pitchConflict = matchingPitch && matchingPitch.status !== "free";

        return `
        <article class="site-contact-request-card">
          <div class="site-contact-request-header">
            <div>
              <strong>${escapeHtml(entry.title || entry.name || "Unbekannt")}</strong>
              <p>${escapeHtml(entry.inquiryType || "Anfrage")} &middot; ${escapeHtml(entry.subtitle || "-")}</p>
              ${hasDates ? `<p class="site-contact-request-dates">${escapeHtml(arrivalDisplay)} &ndash; ${escapeHtml(departureDisplay)}${pitchConflict ? ` <span class="site-contact-request-conflict">&#9888; Platz in diesem Zeitraum bereits belegt</span>` : ""}</p>` : ""}
            </div>
            <span class="status-chip ${entry.status === "done" ? "reserved" : "free"}">${entry.status === "done" ? "Erledigt" : "Neu"}</span>
          </div>
          <div class="site-contact-request-meta">
            <a href="mailto:${escapeHtml(entry.email || "")}">${escapeHtml(entry.email || "-")}</a>
            <span>${escapeHtml(entry.phone || "Keine Telefonnummer")}</span>
            <span>${escapeHtml(formatDateTimeDisplay(entry.createdAt))}</span>
          </div>
          ${entry.detail ? `<p class="site-contact-request-message">${escapeHtml(entry.detail)}</p>` : ""}
          <p class="site-contact-request-message">${escapeHtml(entry.message || "")}</p>
          <div class="site-contact-request-actions">
            <div class="site-contact-request-actions-primary">
              <button type="button" data-contact-request-status="${entry.id}" data-request-type="${entry.sourceType}" data-status-value="${entry.status === "done" ? "new" : "done"}">
                ${entry.status === "done" ? "Als neu markieren" : "Als erledigt markieren"}
              </button>
              <button type="button" class="is-danger" data-contact-request-delete="${entry.id}" data-request-type="${entry.sourceType}">
                Löschen
              </button>
            </div>
            <button type="button" data-contact-request-reply-toggle="${entry.id}" class="site-contact-request-reply-toggle">
              Antworten
            </button>
          </div>
          <div class="site-contact-request-reply" id="reply-${entry.id}" hidden>
            <textarea data-contact-request-reply-message="${entry.id}" rows="4" placeholder="Antwort eingeben..."></textarea>
            <div class="site-contact-request-reply-actions">
              <button type="button" class="is-confirm" data-contact-request-confirm="${entry.id}" data-request-type="${entry.sourceType}">
                Bestätigen
              </button>
              <button type="button" class="is-danger" data-contact-request-cancel="${entry.id}" data-request-type="${entry.sourceType}">
                Ablehnen
              </button>
              <button type="button" data-contact-request-reply-send="${entry.id}" data-request-type="${entry.sourceType}" style="margin-left:auto">
                Senden
              </button>
            </div>
          </div>
        </article>
      `;
      })
    .join("");

  // Restore open reply box state after re-render
  openReplies.forEach((textValue, id) => {
    const replyBox = list.querySelector(`#reply-${id}`);
    const textarea = list.querySelector(`[data-contact-request-reply-message="${id}"]`);
    if (replyBox) {
      replyBox.hidden = false;
    }
    if (textarea && textValue !== undefined) {
      textarea.value = textValue;
    }
  });

  list.querySelectorAll("[data-contact-request-status]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.getAttribute("data-contact-request-status");
      const requestType = button.getAttribute("data-request-type");
      const status = button.getAttribute("data-status-value");
      const endpoint = requestType === "booking" ? `/api/admin/bookings/${id}` : `/api/admin/contact-requests/${id}`;
      const previousInquiries = [...editorState.inquiries];
      editorState.inquiries = editorState.inquiries.map((entry) => (entry.id === id ? { ...entry, status } : entry));
      renderContactRequests();

      publicApi(endpoint, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }).catch((error) => {
        editorState.inquiries = previousInquiries;
        renderContactRequests();
        setEditorStatusMessage(error.message);
      });
    });
  });

  list.querySelectorAll("[data-contact-request-reply-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.getAttribute("data-contact-request-reply-toggle");
      const replyBox = document.querySelector(`#reply-${id}`);
      const entry = (editorState.inquiries || []).find((item) => item.id === id);
      const textarea = document.querySelector(`[data-contact-request-reply-message="${id}"]`);
      if (!replyBox) {
        return;
      }
      replyBox.hidden = !replyBox.hidden;
    });
  });

  list.querySelectorAll("[data-contact-request-reply-send]").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = button.getAttribute("data-contact-request-reply-send");
      const requestType = button.getAttribute("data-request-type");
      const textarea = document.querySelector(`[data-contact-request-reply-message="${id}"]`);
      const message = String(textarea?.value || "").trim();

      if (!message) {
        return;
      }

      button.disabled = true;
      button.dataset.loading = "true";

      const replyBox = document.querySelector(`#reply-${id}`);
      const pendingAction = replyBox?.dataset.pendingAction || "reply";

      try {
        if (pendingAction === "confirm" && requestType === "booking") {
          const confirmBooking = (force = false) =>
            publicApi(`/api/admin/inquiries/booking/${id}/confirm`, {
              method: "POST",
              body: JSON.stringify({ message, force }),
            });
          try {
            await confirmBooking();
          } catch (error) {
            if (error.status !== 409 || !window.confirm(`${error.message}\n\nTrotzdem bestätigen?`)) throw error;
            await confirmBooking(true);
          }
          refreshPublicData({ showLoading: false }).catch(() => {});
        } else {
          await publicApi(`/api/admin/inquiries/${requestType}/${id}/reply`, {
            method: "POST",
            body: JSON.stringify({ message }),
          });
        }
        editorState.inquiries = editorState.inquiries.map((entry) => (entry.id === id ? { ...entry, status: "done" } : entry));
        if (textarea) textarea.value = "";
        if (replyBox) {
          replyBox.hidden = true;
          delete replyBox.dataset.pendingAction;
        }
        renderContactRequests();
      } catch (error) {
        setEditorStatusMessage(error.message || "Antwort konnte nicht gesendet werden.");
      } finally {
        button.disabled = false;
        button.dataset.loading = "false";
      }
    });
  });

  list.querySelectorAll("[data-contact-request-confirm]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.getAttribute("data-contact-request-confirm");
      const entry = (editorState.inquiries || []).find((item) => item.id === id);
      const textarea = document.querySelector(`[data-contact-request-reply-message="${id}"]`);
      const replyBox = document.querySelector(`#reply-${id}`);
      if (textarea) textarea.value = buildBookingConfirmationMessage(entry || {});
      if (replyBox) replyBox.dataset.pendingAction = "confirm";
      button.closest(".site-contact-request-reply-actions")
        ?.querySelectorAll(".is-confirm, .is-danger")
        .forEach((b) => b.classList.remove("is-selected"));
      button.classList.add("is-selected");
      textarea?.focus();
    });
  });

  list.querySelectorAll("[data-contact-request-cancel]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.getAttribute("data-contact-request-cancel");
      const entry = (editorState.inquiries || []).find((item) => item.id === id);
      const textarea = document.querySelector(`[data-contact-request-reply-message="${id}"]`);
      const replyBox = document.querySelector(`#reply-${id}`);
      if (textarea) textarea.value = buildBookingRejectionMessage(entry || {});
      if (replyBox) replyBox.dataset.pendingAction = "cancel";
      button.closest(".site-contact-request-reply-actions")
        ?.querySelectorAll(".is-confirm, .is-danger")
        .forEach((b) => b.classList.remove("is-selected"));
      button.classList.add("is-selected");
      textarea?.focus();
    });
  });

  list.querySelectorAll("[data-contact-request-delete]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.getAttribute("data-contact-request-delete");
      const requestType = button.getAttribute("data-request-type");
      const previousInquiries = [...editorState.inquiries];
      editorState.inquiries = editorState.inquiries.filter((entry) => entry.id !== id);
      renderContactRequests();

      publicApi(`/api/admin/inquiries/${requestType}/${id}`, {
        method: "DELETE",
      }).catch((error) => {
        editorState.inquiries = previousInquiries;
        renderContactRequests();
        setEditorStatusMessage(error.message);
      });
    });
  });
};

const updateInquiryBadge = () => {
  const badge = document.querySelector("#site-editor-contact-requests-badge");
  const inquiriesButton = document.querySelector("#site-editor-contact-requests");
  if (!badge) {
    return;
  }

  const totalCount = (editorState.inquiries || []).length;
  const count = (editorState.inquiries || []).filter((entry) => entry.status !== "done").length;

  if (inquiriesButton) {
    inquiriesButton.hidden = totalCount <= 0;
  }

  if (count <= 0) {
    badge.textContent = "";
    badge.hidden = true;
    return;
  }

  badge.textContent = String(count);
  badge.hidden = false;
};

const setEditorStatusMessage = (message) => {
  const status = document.querySelector("#site-editor-status");
  if (status) {
    status.textContent = message;
  }
};

const getAdminDisplayEmail = () => {
  const sessionEmail = String(editorState.session?.user?.email || "").trim();

  if (sessionEmail && sessionEmail !== "admin@local.test") {
    return sessionEmail;
  }

  return String(bootstrapData.settings.bookingRecipientEmail || defaultBootstrap.settings.bookingRecipientEmail || sessionEmail).trim();
};

// ─── Stellplätze im Edit-Modus anlegen, ändern, löschen ─────────────────────
// Die Liste kommt aus /api/admin/pitches (auch inaktive Plätze). Belegung und
// Status für die Farbe stammen aus den öffentlichen Daten.
const loadEditorPitches = async () => {
  const data = await publicApi("/api/admin/pitches");
  editorState.adminPitches = Array.isArray(data?.pitches) ? data.pitches : [];
};

const getEditorZonePitches = (zone) => {
  const publicByKey = new Map((bootstrapData.pitches || []).map((pitch) => [`${pitch.zone}:${pitch.number}`, pitch]));
  return (editorState.adminPitches || [])
    .filter((pitch) => pitch.zone === zone)
    .map((pitch) => ({ ...pitch, status: publicByKey.get(`${pitch.zone}:${pitch.number}`)?.status || pitch.status || "free" }))
    .sort((a, b) => a.number - b.number);
};

const createEditorPitchButton = (pitch) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `pitch-button is-${pitch.status}${pitch.active === false ? " is-inactive" : ""}`;
  button.textContent = String(pitch.number);
  button.dataset.pitchId = pitch.id;
  button.title = `${pitch.active === false ? "Inaktiv" : "Aktiv"} · Klicken zum Bearbeiten, ziehen zum Verschieben`;
  button.addEventListener("click", () => {
    if (editorState.justDragged) {
      editorState.justDragged = false;
      return;
    }
    openPitchEditorPanel(pitch.zone, pitch);
  });
  return button;
};

const closePitchEditorPanel = () => {
  document.querySelectorAll(".pitch-editor-panel").forEach((panel) => panel.remove());
};

const nextFreePitchNumber = (zone) => {
  const used = new Set((editorState.adminPitches || []).filter((pitch) => pitch.zone === zone).map((pitch) => Number(pitch.number)));
  let number = 1;
  while (used.has(number)) number += 1;
  return number;
};

// Offene, noch nicht gespeicherte Verschiebung eines Platzes umhängen/verwerfen
const movePendingPitchPosition = (zone, fromNumber, toNumber) => {
  const bucket = editorState.pending.pitchPositions[`${zone}v2`];
  if (!bucket || !(String(fromNumber) in bucket)) return;
  const value = bucket[String(fromNumber)];
  delete bucket[String(fromNumber)];
  if (toNumber) bucket[String(toNumber)] = value;
  updateSaveButtonState();
};

const openPitchEditorPanel = (zone, pitch) => {
  closePitchEditorPanel();
  if (!pitchDetailMap) return;
  const isNew = !pitch;
  const template = getPitchTemplate(zone);
  const currentButton = isNew ? null : pitchDetailMap.querySelector(`.pitch-point[data-pitch-id="${CSS.escape(pitch.id)}"]`);

  const panel = document.createElement("div");
  panel.className = "pitch-editor-panel";
  panel.dataset.editorUi = "";
  panel.innerHTML = `
    <h4></h4>
    <label class="pitch-editor-field">Nummer <input type="number" min="1" max="999" step="1" data-field="number" /></label>
    <label class="pitch-editor-check"><input type="checkbox" data-field="active" /> Aktiv (auf der Website buchbar)</label>
    <p class="pitch-editor-hint"></p>
    <p class="pitch-editor-status" role="status"></p>
    <div class="pitch-editor-actions">
      <button type="button" data-action="delete" class="pitch-editor-delete">Löschen</button>
      <button type="button" data-action="cancel">Abbrechen</button>
      <button type="button" data-action="save" class="pitch-editor-save">${isNew ? "Anlegen" : "Übernehmen"}</button>
    </div>`;
  const title = panel.querySelector("h4");
  const numberInput = panel.querySelector('[data-field="number"]');
  const activeInput = panel.querySelector('[data-field="active"]');
  const hint = panel.querySelector(".pitch-editor-hint");
  const status = panel.querySelector(".pitch-editor-status");
  const deleteButton = panel.querySelector('[data-action="delete"]');
  const saveButton = panel.querySelector('[data-action="save"]');

  title.textContent = isNew ? `Neuer Stellplatz, ${getZoneDisplayName(zone)}` : `${getZoneDisplayName(zone)}, Stellplatz ${pitch.number}`;
  numberInput.value = String(isNew ? nextFreePitchNumber(zone) : pitch.number);
  activeInput.checked = isNew ? true : pitch.active !== false;
  deleteButton.hidden = isNew;
  hint.textContent = isNew
    ? "Der Platz erscheint in der Mitte der Zone. Danach an die richtige Stelle ziehen und oben speichern."
    : "Inaktive Plätze sind auf der Website ausgeblendet, bleiben aber erhalten.";

  const setBusy = (busy) => panel.querySelectorAll("button, input").forEach((element) => { element.disabled = busy; });
  const finish = async (message) => {
    await loadEditorPitches();
    await refreshPublicData({ showLoading: false }).catch(() => {});
    closePitchEditorPanel();
    openPitchDetail(zone, activeDetailReadonly);
    setEditorStatusMessage(message);
  };
  const currentPosition = () => {
    if (currentButton) return { left: currentButton.style.left, top: currentButton.style.top };
    const point = template?.content?.querySelector(`[data-pitch-number="${isNew ? "" : pitch.number}"]`);
    return point ? { left: point.style.left, top: point.style.top } : null;
  };

  saveButton.addEventListener("click", async () => {
    const number = Number(numberInput.value);
    if (!Number.isInteger(number) || number < 1 || number > 999) {
      status.textContent = "Bitte eine Nummer zwischen 1 und 999 eingeben.";
      return;
    }
    setBusy(true);
    status.textContent = "Speichere …";
    try {
      if (isNew) {
        const position = getZoneCenterPosition(zone);
        await publicApi("/api/admin/pitches", {
          method: "POST",
          body: JSON.stringify({ zone, number, active: activeInput.checked, position }),
        });
        const overlay = template?.content?.querySelector(".pitch-detail-overlay");
        if (overlay) {
          overlay.querySelector(`[data-pitch-number="${number}"]`)?.remove();
          overlay.appendChild(createTemplatePitchPoint(number, position));
        }
        await finish(`${getZoneDisplayName(zone)} ${number} angelegt. Jetzt an die richtige Stelle ziehen und speichern.`);
        return;
      }
      const position = currentPosition();
      await publicApi(`/api/admin/pitches/${encodeURIComponent(pitch.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ number, active: activeInput.checked, position }),
      });
      if (number !== Number(pitch.number)) {
        const overlay = template?.content?.querySelector(".pitch-detail-overlay");
        overlay?.querySelector(`[data-pitch-number="${number}"]`)?.remove();
        const point = overlay?.querySelector(`[data-pitch-number="${pitch.number}"]`);
        if (point) {
          point.dataset.pitchNumber = String(number);
          point.textContent = String(number);
          if (position) {
            point.style.left = position.left;
            point.style.top = position.top;
          }
        }
        movePendingPitchPosition(zone, pitch.number, null);
      }
      await finish(`${getZoneDisplayName(zone)} ${number} gespeichert.`);
    } catch (error) {
      setBusy(false);
      deleteButton.hidden = isNew;
      status.textContent = error.message;
    }
  });

  deleteButton.addEventListener("click", async () => {
    if (deleteButton.dataset.confirm !== "1") {
      deleteButton.dataset.confirm = "1";
      deleteButton.textContent = "Wirklich löschen?";
      status.textContent = "Nochmal klicken zum endgültigen Löschen.";
      return;
    }
    setBusy(true);
    status.textContent = "Lösche …";
    try {
      await publicApi(`/api/admin/pitches/${encodeURIComponent(pitch.id)}`, { method: "DELETE" });
      template?.content?.querySelector(`.pitch-detail-overlay [data-pitch-number="${pitch.number}"]`)?.remove();
      movePendingPitchPosition(zone, pitch.number, null);
      await finish(`${getZoneDisplayName(zone)} ${pitch.number} gelöscht.`);
    } catch (error) {
      setBusy(false);
      deleteButton.dataset.confirm = "";
      deleteButton.textContent = "Löschen";
      status.textContent = error.message;
    }
  });

  panel.querySelector('[data-action="cancel"]').addEventListener("click", closePitchEditorPanel);
  pitchDetailMap.appendChild(panel);
  numberInput.focus();
};

const bindPitchDrag = () => {
  if (!editorState.active || !pitchDetailMap) {
    return;
  }

  pitchDetailMap.querySelectorAll(".pitch-point").forEach((button) => {
    button.onpointerdown = (event) => {
      if (!editorState.active) {
        return;
      }
      const overlay = button.parentElement;
      if (!overlay.classList.contains("pitch-detail-overlay")) {
        return;
      }
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      editorState.drag = { button, overlay, moved: false };
    };
  });
};

document.addEventListener("pointermove", (event) => {
  if (!editorState.drag) {
    return;
  }
  const { button, overlay } = editorState.drag;
  const rect = overlay.getBoundingClientRect();
  const left = ((event.clientX - rect.left) / rect.width) * 100;
  const top = ((event.clientY - rect.top) / rect.height) * 100;
  const clampedLeft = Math.max(0, Math.min(100, left));
  const clampedTop = Math.max(0, Math.min(100, top));
  editorState.drag.moved = true;
  button.style.left = `${clampedLeft.toFixed(2)}%`;
  button.style.top = `${clampedTop.toFixed(2)}%`;
});

document.addEventListener("pointerup", () => {
  if (!editorState.drag || !activeDetailZone) {
    editorState.drag = null;
    return;
  }
  const { button } = editorState.drag;
  const source = document.querySelector(
    `#pitch-template-${activeDetailZone} [data-pitch-number="${button.textContent.trim()}"]`,
  );
  if (source) {
    source.style.left = button.style.left;
    source.style.top = button.style.top;
  }
  syncActiveDetailPositionsToTemplate(activeDetailZone);
  if (editorState.drag.moved) {
    // "v2": Positionen im Ausschnitt des basemap.at-Luftbilds (siehe lib/content.js).
    const zone = `${activeDetailZone}v2`;
    editorState.pending.pitchPositions[zone] = editorState.pending.pitchPositions[zone] || {};
    editorState.pending.pitchPositions[zone][button.textContent.trim()] = { left: button.style.left, top: button.style.top };
    updateSaveButtonState();
  }
  editorState.justDragged = Boolean(editorState.drag.moved);
  window.setTimeout(() => {
    editorState.justDragged = false;
  }, 180);
  editorState.drag = null;
});

const initPublicEditor = async () => {
  initPublicEditorShell();
  document.querySelector(".site-editor").hidden = false;
  const toggle = document.querySelector("#site-editor-toggle");
  const panel = document.querySelector("#site-editor-panel");
  const loginForm = document.querySelector("#site-editor-login");
  const loginSubmitButton = loginForm?.querySelector('button[type="submit"]');
  const loginStatus = document.querySelector("#site-editor-login-status");
  const actions = document.querySelector("#site-editor-actions");
  const enableButton = document.querySelector("#site-editor-enable");
  const saveButton = document.querySelector("#site-editor-save");
  const logoutButton = document.querySelector("#site-editor-logout");
  const userText = document.querySelector("#site-editor-user");
  const editorLanguageButtons = document.querySelectorAll(".editor-language-button");
  const priceButton = document.querySelector("#site-editor-prices");
  const contactRequestsButton = document.querySelector("#site-editor-contact-requests");
  const settingsButton = document.querySelector("#site-editor-settings");
  const priceModal = document.querySelector("#site-price-modal");
  const settingsModal = document.querySelector("#site-settings-modal");
  const contactRequestsModal = document.querySelector("#site-contact-requests-modal");
  const detailSaveButton = ensurePitchDetailSaveButton();
  const bookingEmailInput = document.querySelector("#site-settings-booking-email");
  const bookingPhoneInput = document.querySelector("#site-settings-booking-phone");
  const senderNameInput = document.querySelector("#site-settings-sender-name");
  const currentPasswordInput = document.querySelector("#site-settings-current-password");
  const currentPasswordError = document.querySelector("#site-settings-current-password-error");
  const newPasswordInput = document.querySelector("#site-settings-new-password");
  const confirmPasswordInput = document.querySelector("#site-settings-confirm-password");
  const changePasswordButton = document.querySelector("#site-settings-change-password");

  const setButtonLoading = (button, isLoading) => {
    if (!button) {
      return;
    }

    const labelTarget = button.querySelector("[data-button-label]") || button;

    if (!labelTarget.dataset.defaultLabel) {
      labelTarget.dataset.defaultLabel = labelTarget.textContent.trim();
    }

    button.disabled = isLoading;
    button.dataset.loading = isLoading ? "true" : "false";
    labelTarget.textContent = isLoading ? `${labelTarget.dataset.defaultLabel}...` : labelTarget.dataset.defaultLabel;
  };

  const clearPasswordInputs = () => {
    if (currentPasswordInput) {
      currentPasswordInput.value = "";
    }
    if (currentPasswordError) {
      currentPasswordError.textContent = "";
      currentPasswordError.hidden = true;
    }
    if (newPasswordInput) {
      newPasswordInput.value = "";
    }
    if (confirmPasswordInput) {
      confirmPasswordInput.value = "";
    }
  };

  const loadAdminBootstrap = async () => {
    const adminData = await publicApi("/api/admin/bootstrap");
    bootstrapData = {
      ...bootstrapData,
      settings: {
        ...bootstrapData.settings,
        ...(adminData.settings || {}),
      },
      prices: Array.isArray(adminData.prices) && adminData.prices.length > 0 ? adminData.prices : bootstrapData.prices,
      pitches:
        Array.isArray(adminData.pitches) && adminData.pitches.length > 0 ? adminData.pitches : bootstrapData.pitches,
    };
    editorState.inquiries = buildAdminInquiries(adminData);
    updateInquiryBadge();
    updateContactLinks();
    renderSitePlan();
    renderPricingTable();
    updateBookingEstimate();
  };

  const updateEditorAuthUi = () => {
    const isLoggedIn = Boolean(editorState.session?.user);
    loginForm.hidden = isLoggedIn;
    actions.hidden = !isLoggedIn;

    if (isLoggedIn) {
      localStorage.setItem(AUTH_CACHE_KEY, "1");
      localStorage.setItem(AUTH_CACHE_EMAIL_KEY, String(editorState.session?.user?.email || ""));
      editorState.panelOpen = localStorage.getItem("siteEditorPanelOpen") === "1";
      panel.hidden = !editorState.panelOpen;
      loginForm.reset();
      userText.textContent = getAdminDisplayEmail();
      loginStatus.textContent = "";
      return;
    }

    editorState.panelOpen = false;
    localStorage.removeItem(AUTH_CACHE_KEY);
    localStorage.removeItem(AUTH_CACHE_EMAIL_KEY);
    localStorage.setItem("siteEditorPanelOpen", "0");
    panel.hidden = true;
    userText.textContent = "";
    if (editorState.active) {
      editorState.active = false;
      document.body.classList.remove("is-editor-active");
      removeEditorPencils();
    }
    updatePitchDetailEditorUi();
  };

  editorState.panelOpen = localStorage.getItem("siteEditorPanelOpen") === "1";

  toggle.addEventListener("click", () => {
    editorState.panelOpen = !editorState.panelOpen;
    panel.hidden = !editorState.panelOpen;
    localStorage.setItem("siteEditorPanelOpen", editorState.panelOpen ? "1" : "0");
  });

  editorLanguageButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.language === currentLanguage) {
        return;
      }
      setLanguage(button.dataset.language === "en" ? "en" : "de", { reload: true });
    });
  });

  document.querySelectorAll("[data-price-close]").forEach((button) =>
    button.addEventListener("click", () => {
      if (publicPriceEditor?.isDirty() && !confirm("Änderungen verwerfen?")) return;
      priceModal.hidden = true;
    }),
  );
  document.querySelectorAll("[data-settings-close]").forEach((button) =>
    button.addEventListener("click", () => {
      settingsModal.hidden = true;
      clearPasswordInputs();
    }),
  );
  document.querySelectorAll("[data-contact-requests-close]").forEach((button) =>
    button.addEventListener("click", () => {
      contactRequestsModal.hidden = true;
      setButtonLoading(contactRequestsButton, false);
    }),
  );
  document.querySelectorAll("[data-links-close]").forEach((button) =>
    button.addEventListener("click", () => {
      closeLinksEditor();
    }),
  );


  detailSaveButton?.addEventListener("click", saveContentChanges);

  document.querySelector("#site-links-save").addEventListener("click", saveLinksEditor);
  document.querySelector("#site-links-add").addEventListener("click", () => {
    const table = document.querySelector("#site-links-table");
    table.insertAdjacentHTML(
      "beforeend",
      `
        <div class="site-price-row" data-link-row="new">
          <input type="text" data-link-label value="Neuer Link" />
          <input type="url" data-link-url value="https://" />
          <button type="button" class="site-price-remove">L&ouml;schen</button>
        </div>
      `,
    );
    table.querySelector(".site-price-row:last-child .site-price-remove").addEventListener("click", (event) => {
      event.currentTarget.closest("[data-link-row]").remove();
    });
  });
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginStatus.textContent = "";
    const formData = new FormData(loginForm);
    setButtonLoading(loginSubmitButton, true);
    try {
      editorState.session = await publicApi("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      });
      await loadAdminBootstrap();
      updateEditorAuthUi();
    } catch (error) {
      loginStatus.textContent = error.message;
    } finally {
      setButtonLoading(loginSubmitButton, false);
    }
  });

  if (localStorage.getItem(AUTH_CACHE_KEY) === "1") {
    editorState.session = {
      user: {
        email: localStorage.getItem(AUTH_CACHE_EMAIL_KEY) || bootstrapData.settings.bookingRecipientEmail || "admin",
        role: "admin",
      },
    };
    updateEditorAuthUi();
  }

  // Sitzungsprüfung läuft im Hintergrund: die Seite (Buttons, Karten, Daten)
  // wartet nicht mehr auf diese Server-Antwort.
  publicApi("/api/auth/session")
    .then((session) => {
      editorState.session = session;
      updateEditorAuthUi();
      if (session?.user) {
        loadAdminBootstrap().catch((error) => {
          setEditorStatusMessage(error.message || "Admin-Daten konnten nicht geladen werden.");
        });
      }
    })
    .catch((error) => {
      editorState.session = null;
      updateEditorAuthUi();
      loginStatus.textContent = error.message;
    });

  enableButton.addEventListener("click", () => {
    editorState.active = !editorState.active;
    enableButton.textContent = editorState.active ? "Edit-Modus aktiv" : "Edit-Modus";
    document.body.classList.toggle("is-editor-active", editorState.active);
    if (editorState.active) {
      addEditorPencils();
      bindPitchDrag();
      loadEditorPitches()
        .then(() => {
          if (activeDetailZone && pitchDetailModal && !pitchDetailModal.hidden) {
            openPitchDetail(activeDetailZone, activeDetailReadonly);
          }
        })
        .catch((error) => setEditorStatusMessage(`Stellplätze nicht geladen: ${error.message}`));
    } else {
      removeEditorPencils();
    }
    updatePitchDetailEditorUi();
  });

  saveButton.addEventListener("click", saveContentChanges);
  updateSaveButtonState();

  priceButton.addEventListener("click", async () => {
    priceModal.hidden = false;
    const container = document.querySelector("#site-price-editor");
    try {
      await loadScriptOnce("/pricing.js", () => window.Pricing);
      await loadScriptOnce("/price-editor.js", () => window.PriceEditor);
      const data = await publicApi("/api/admin/prices");
      if (publicPriceEditor) {
        publicPriceEditor.reset(data.prices, data.version);
        return;
      }
      container.innerHTML = "";
      const zones = [...new Map((bootstrapData.pitches || []).map((p) => [p.zone, p.zoneLabel || p.zone]))];
      publicPriceEditor = window.PriceEditor.mount(container, {
        prices: data.prices,
        version: data.version,
        zones,
        save: (prices, version) => publicApi("/api/admin/prices", { method: "PUT", body: JSON.stringify({ prices, version }) }),
        reload: () => publicApi("/api/admin/prices"),
        onSaved: (res) => {
          bootstrapData.prices = res.prices;
          renderPricingTable();
          renderBookingPitchOptions();
          updateBookingEstimate();
          priceModal.hidden = true;
          setEditorStatusMessage("Preise gespeichert – gilt auch in der App.");
        },
        onClose: () => {
          priceModal.hidden = true;
        },
      });
    } catch (error) {
      container.innerHTML = `<p>Preise konnten nicht geladen werden: ${escapeHtml(error.message)}</p>`;
    }
  });

  contactRequestsButton.addEventListener("click", async () => {
    setButtonLoading(contactRequestsButton, true);
    contactRequestsModal.hidden = false;
    renderContactRequests();
    try {
      await loadAdminBootstrap();
      renderContactRequests();
    } catch (error) {
      setEditorStatusMessage(error.message || "Anfragen konnten nicht geladen werden.");
    } finally {
      setButtonLoading(contactRequestsButton, false);
    }
  });

  settingsButton.addEventListener("click", () => {
    bookingEmailInput.value =
      bootstrapData.settings.bookingRecipientEmail || defaultBootstrap.settings.bookingRecipientEmail;
    bookingPhoneInput.value = bootstrapData.settings.bookingPhone || defaultBootstrap.settings.bookingPhone;
    senderNameInput.value = bootstrapData.settings.senderName || defaultBootstrap.settings.senderName;
    clearPasswordInputs();
    settingsModal.hidden = false;
  });

  document.querySelector("#site-settings-save").addEventListener("click", async () => {
    const bookingRecipientEmail = String(bookingEmailInput.value || "").trim();
    const bookingPhone = String(bookingPhoneInput.value || "").trim();
    const senderName = String(senderNameInput.value || "").trim();
    const requiredSettings = [bookingRecipientEmail, bookingPhone, senderName];
    if (requiredSettings.some((value) => !String(value || "").trim())) {
      const status = document.querySelector("#site-editor-status");
      if (status) {
        status.textContent = "Bitte alle Pflichtfelder in den Einstellungen ausfüllen.";
      }
      return;
    }
    const result = await publicApi("/api/admin/settings", {
      method: "PUT",
      body: JSON.stringify({ bookingRecipientEmail, bookingPhone, senderName }),
    });
    bootstrapData.settings = {
      ...bootstrapData.settings,
      ...(result.settings || {}),
    };
    updateContactLinks();
    settingsModal.hidden = true;
    const status = document.querySelector("#site-editor-status");
    if (status) {
      status.textContent = "Einstellungen gespeichert.";
    }
  });

  changePasswordButton?.addEventListener("click", async () => {
    const currentPassword = String(currentPasswordInput?.value || "");
    const newPassword = String(newPasswordInput?.value || "");
    const confirmPassword = String(confirmPasswordInput?.value || "");
    const status = document.querySelector("#site-editor-status");

    if (!currentPassword || !newPassword || !confirmPassword) {
      if (currentPasswordError) {
        currentPasswordError.textContent = "";
        currentPasswordError.hidden = true;
      }
      if (status) {
        status.textContent = "Bitte alle Passwort-Felder ausfüllen.";
      }
      return;
    }

    if (newPassword !== confirmPassword) {
      if (currentPasswordError) {
        currentPasswordError.textContent = "";
        currentPasswordError.hidden = true;
      }
      if (status) {
        status.textContent = "Die neuen Passwörter stimmen nicht überein.";
      }
      return;
    }

    try {
      setButtonLoading(changePasswordButton, true);
      if (currentPasswordError) {
        currentPasswordError.textContent = "";
        currentPasswordError.hidden = true;
      }
      if (status) {
        status.textContent = "Admin-Passwort wird geändert.";
      }

      await publicApi("/api/admin/account/password", {
        method: "PATCH",
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      clearPasswordInputs();
      if (status) {
        status.textContent = "Admin-Passwort gespeichert.";
      }
    } catch (error) {
      const message = error.message || "Admin-Passwort konnte nicht geändert werden.";
      const isCurrentPasswordError =
        /aktuelle Passwort/i.test(message) || /nicht korrekt/i.test(message) || /ungültig/i.test(message);
      if (currentPasswordError) {
        currentPasswordError.textContent = isCurrentPasswordError ? message : "";
        currentPasswordError.hidden = !isCurrentPasswordError;
      }
      if (status) {
        status.textContent = message;
      }
    } finally {
      setButtonLoading(changePasswordButton, false);
    }
  });

  logoutButton.addEventListener("click", async () => {
    await publicApi("/api/auth/logout", { method: "POST", body: JSON.stringify({}) });
    editorState.session = null;
    updateEditorAuthUi();
  });
};

initLanguageSwitch();
applyLanguageState();
initNavIndicator();
initOverviewCardLinks();
initParallaxBanners();
initPageReadyState();
initSpeculativeLoading();

if (year) {
  year.textContent = new Date().getFullYear();
}

if (navToggle && nav) {
  navToggle.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });

  const closeNav = () => {
    if (nav.classList.contains("is-open")) {
      nav.classList.remove("is-open");
      navToggle.setAttribute("aria-expanded", "false");
    }
  };

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeNav);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeNav();
    }
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".site-header")) {
      closeNav();
    }
  });
}

const init = async () => {
  try {
    await initPublicEditor();
  } catch (_error) {
    // Keep public interactions usable even when the editor backend is unavailable.
  }

  syncFormDatesToAvailability();
  await refreshPublicData();
  closePitchDetail();
  bindZoneHighlight();
  bindZoneMap();
  applyPitchFromQuery();

  zoneDetailTriggers.forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const zone = trigger.dataset.zoneDetailTrigger;
      const isReadonly = trigger.dataset.zoneReadonly === "true";
      const zoneMap = getZoneMap();
      if (zoneMap && !editorState.active) {
        zoomIntoZone(zoneMap, zone);
      } else {
        // Im Editor-Modus bleibt die Detailansicht (Dialog), dort werden Positionen gezogen und gespeichert.
        openPitchDetail(zone, isReadonly);
      }
      refreshPublicData().catch(() => {});
    });
  });

  pitchDetailCloseButtons.forEach((button) => {
    button.addEventListener("click", closePitchDetail);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && pitchDetailModal && !pitchDetailModal.hidden) {
      closePitchDetail();
    }
  });

  const runLiveRefresh = async () => {
    if (document.visibilityState === "hidden") {
      return;
    }
    await refreshPublicData({ showLoading: false });
  };

  if (liveRefreshTimer) {
    window.clearInterval(liveRefreshTimer);
  }

  // Live-Verfügbarkeit nur auf Seiten, die sie anzeigen (Buchen, Lageplan).
  // Der Server cached die Belegung 10 s, häufigeres Abfragen bringt nichts.
  const pageShowsAvailability = Boolean(
    document.querySelector(".availability-zone-count, [data-zone-count], #pitch-detail-modal, #booking-form"),
  );

  if (pageShowsAvailability) {
    liveRefreshTimer = window.setInterval(() => {
      runLiveRefresh().catch(() => {});
    }, LIVE_REFRESH_INTERVAL_MS);

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        runLiveRefresh().catch(() => {});
      }
    });
  }

  const triggerAvailabilityRefresh = async () => {
    syncAvailabilityDatesToForm();
    updateBookingEstimate();
    await refreshPublicData();
  };

  // Keine Anreise in der Vergangenheit auswählbar (Server prüft zusätzlich)
  const todayLocal = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Vienna" });
  [availabilityArrivalInput, availabilityDepartureInput, bookingForm?.elements?.arrival, bookingForm?.elements?.departure]
    .filter(Boolean)
    .forEach((input) => input.setAttribute("min", todayLocal));

  [availabilityArrivalInput, availabilityDepartureInput].forEach((input) => {
    input?.addEventListener("change", () => {
      triggerAvailabilityRefresh().catch(() => {});
    });
    input?.addEventListener("input", () => {
      syncAvailabilityDatesToForm();
      updateBookingEstimate();
    });
  });

  if (bookingForm && formStatus) {
    const childrenAgeInput = bookingForm.querySelector('input[name="childrenAge"]');
    const bookingSubmitButton = bookingForm.querySelector('button[type="submit"]');
    const arrivalInput = bookingForm.querySelector('input[name="arrival"]');
    const departureInput = bookingForm.querySelector('input[name="departure"]');
    if (bookingSubmitButton && !bookingSubmitButton.dataset.defaultLabel) {
      bookingSubmitButton.dataset.defaultLabel = bookingSubmitButton.textContent.trim();
    }
    const setSubmitButtonLoading = (button, isLoading) => {
      if (!button) {
        return;
      }
      if (!button.dataset.defaultLabel) {
        button.dataset.defaultLabel = button.textContent.trim();
      }
      button.disabled = isLoading;
      button.dataset.loading = isLoading ? "true" : "false";
      button.textContent = isLoading ? button.dataset.defaultLabel : button.dataset.defaultLabel;
    };

    const resetBookingSubmitButton = () => {
      if (!bookingSubmitButton) {
        return;
      }
      bookingSubmitButton.textContent = bookingSubmitButton.dataset.defaultLabel || "Anfrage senden";
      bookingSubmitButton.classList.remove("is-success");
      bookingSubmitButton.dataset.loading = "false";
      bookingSubmitButton.disabled = false;
    };

    childrenAgeInput?.addEventListener("blur", () => {
      const normalized = normalizeChildAges(childrenAgeInput.value);
      if (normalized) {
        childrenAgeInput.value = normalized;
      }
    });

    bookingForm.addEventListener("input", () => {
      resetBookingSubmitButton();
      updateBookingEstimate();
    });

    bookingForm.addEventListener("change", () => {
      resetBookingSubmitButton();
      updateBookingEstimate();
    });

    [arrivalInput, departureInput].forEach((input) => {
      input?.addEventListener("change", () => {
        syncFormDatesToAvailability();
        refreshPublicData().catch(() => {});
      });
    });

    updateBookingEstimate();

    bookingForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const data = new FormData(bookingForm);
      const selectedExtras = getSelectedExtras();
      const children = Number(data.get("children") || 0);
      const requiredValues = [
        data.get("name"),
        data.get("street"),
        data.get("city"),
        data.get("country"),
        data.get("email"),
        data.get("phone"),
        data.get("arrival"),
        data.get("departure"),
        data.get("adults"),
        data.get("children"),
      ];

      const hasMissingField = requiredValues.some((value) => !String(value || "").trim());

      if (hasMissingField) {
        formStatus.textContent = t("Bitte alle Pflichtfelder ausfüllen, damit die Anfrage vorbereitet werden kann.", "Please fill in all required fields so the request can be prepared.");
        return;
      }

      // mindestens ein Fahrzeug/Zelt (Anzahl-Position der Gruppe „Platz“, ohne Hund)
      const pitchKeys = new Set(
        (window.Pricing ? window.Pricing.normalizePrices(bootstrapData.prices) : [])
          .filter((price) => price.when === "qty" && price.group === "pitch" && price.key !== "hund")
          .map((price) => price.key),
      );
      if (pitchKeys.size > 0 && !Object.keys(selectedExtras).some((key) => pitchKeys.has(key))) {
        formStatus.textContent = t("Bitte mindestens ein Fahrzeug oder Zelt angeben.", "Please enter at least one vehicle or tent.");
        return;
      }

      if (children > 0 && !String(data.get("childrenAge") || "").trim()) {
        formStatus.textContent = t("Bitte das Alter der Kinder angeben.", "Please enter the children's ages.");
        return;
      }

      try {
        formStatus.textContent = t("Anfrage wird gesendet …", "Sending request …");
        setSubmitButtonLoading(bookingSubmitButton, true);
        await submitBooking();
        bookingForm.reset();
        if (availabilityArrivalInput) {
          availabilityArrivalInput.value = "";
        }
        if (availabilityDepartureInput) {
          availabilityDepartureInput.value = "";
        }
        selectedBookingPitch = null;
        if (preferredPitchInput) {
          preferredPitchInput.value = "";
        }
        if (pitchSelectionStatus) {
          pitchSelectionStatus.textContent = t("Noch kein Wunschstellplatz ausgewählt.", "No preferred pitch selected yet.");
        }
        document.querySelectorAll(".pitch-button.is-selected").forEach((button) => {
          button.classList.remove("is-selected");
          button.setAttribute("aria-pressed", "false");
        });
        updateBookingEstimate();
        refreshPublicData().catch(() => {});
        if (bookingSubmitButton) {
          bookingSubmitButton.textContent = t("Anfrage gesendet", "Request sent");
          bookingSubmitButton.classList.add("is-success");
          bookingSubmitButton.dataset.loading = "false";
          bookingSubmitButton.disabled = false;
        }
        formStatus.textContent = t("Danke! Ihre Anfrage ist bei uns eingegangen.", "Thank you! We have received your request.");
      } catch (error) {
        formStatus.textContent = error.message;
        setSubmitButtonLoading(bookingSubmitButton, false);
        // Platz inzwischen vergeben → Verfügbarkeit neu laden, Auswahl wird zurückgesetzt
        if (error.status === 409) refreshPublicData({ showLoading: false }).catch(() => {});
      }
    });
  }

  if (contactForm && contactFormStatus) {
    const contactSubmitButton = contactForm.querySelector('button[type="submit"]');
    if (contactSubmitButton && !contactSubmitButton.dataset.defaultLabel) {
      contactSubmitButton.dataset.defaultLabel = contactSubmitButton.textContent.trim();
    }
    const setSubmitButtonLoading = (button, isLoading) => {
      if (!button) {
        return;
      }
      if (!button.dataset.defaultLabel) {
        button.dataset.defaultLabel = button.textContent.trim();
      }
      button.disabled = isLoading;
      button.dataset.loading = isLoading ? "true" : "false";
      button.textContent = button.dataset.defaultLabel;
    };

    const resetContactSubmitButton = () => {
      if (!contactSubmitButton) {
        return;
      }
      contactSubmitButton.textContent = contactSubmitButton.dataset.defaultLabel || "Anfrage senden";
      contactSubmitButton.classList.remove("is-success");
      contactSubmitButton.dataset.loading = "false";
      contactSubmitButton.disabled = false;
    };

    contactForm.addEventListener("input", resetContactSubmitButton);
    contactForm.addEventListener("change", resetContactSubmitButton);

    contactForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const data = new FormData(contactForm);
      const requiredValues = [data.get("name"), data.get("email"), data.get("message")];
      const hasMissingField = requiredValues.some((value) => !String(value || "").trim());

      if (hasMissingField) {
        contactFormStatus.textContent = t("Bitte alle Pflichtfelder ausfüllen.", "Please fill in all required fields.");
        return;
      }

      try {
        contactFormStatus.textContent = t("Nachricht wird gesendet …", "Sending message …");
        setSubmitButtonLoading(contactSubmitButton, true);
        await submitContactRequest();
        contactForm.reset();
        if (contactSubmitButton) {
          contactSubmitButton.textContent = t("Nachricht gesendet", "Message sent");
          contactSubmitButton.classList.add("is-success");
          contactSubmitButton.dataset.loading = "false";
          contactSubmitButton.disabled = false;
        }
        contactFormStatus.textContent = t("Danke! Ihre Nachricht ist bei uns eingegangen.", "Thank you! We have received your message.");
      } catch (error) {
        contactFormStatus.textContent = error.message;
        setSubmitButtonLoading(contactSubmitButton, false);
      }
    });
  }
};

init();



