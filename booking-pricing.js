// Shared by the website and the booking Apps Script project's Pricing.gs.
var PARTY_PORCH_PROMO_VERSION = "promo-codes-v4";
// Codes are trimmed and case-insensitive. "expires" is the first moment a new
// redemption is rejected; "versions" lists the backend versions that honor it.
// Use "rate" for a percentage off rentals or "amountCents" for a flat amount off.
var PARTY_PORCH_PROMO_CODES = {
  NERFTHANKS10: {
    rate: 0.1, expires: Date.parse("2027-01-01T06:00:00Z"),
    expiredMessage: "NERFTHANKS10 expired. Bookings had to be submitted by December 31, 2026, Houston time.",
    versions: ["nerfthanks10-v1", "promo-codes-v2", "promo-codes-v3", "promo-codes-v4"]
  },
  NERF20: {amountCents: 3000, expires: null, versions: ["promo-codes-v3", "promo-codes-v4"]},
  PARTY10: {amountCents: 1000, expires: null, versions: ["promo-codes-v4"]}
};
function partyPorchPromoPrice_(selection, code, now) {
  var codeKey = typeof code === "string" ? code.trim().toUpperCase() : "";
  if (!codeKey || !Object.prototype.hasOwnProperty.call(PARTY_PORCH_PROMO_CODES, codeKey)) {
    throw new Error("That discount code is not valid.");
  }
  var promo = PARTY_PORCH_PROMO_CODES[codeKey];
  if (!Number.isFinite(now) || (promo.expires !== null && now >= promo.expires)) {
    throw new Error(promo.expiredMessage || codeKey + " has expired.");
  }
  var catalog = {
    nerf: [180, "Nerf Battles"], movie: [375, "Movie Night"], popcorn: [69, "Snack Bar"],
    cottoncandy: [79, "Cotton Candy"], shavedice: [79, "Shaved Ice"],
    photobooth: [375, "Photo Booth"], flower: [225, "Flower Backdrop"],
    water: [225, "Water Battles"], yardgames: [89, "Yard Games"],
    softplay: [295, "Soft Play"], bounce: [255, "White Bounce House"]
  };
  var main = {
    "Nerf Battles": "nerf", "Snack Bar": "", "Photo Booth": "photobooth",
    "Flower Backdrop": "flower", "Water Battles": "water", "Yard Games": "yardgames",
    "Soft Play": "softplay", "White Bounce Houses": "bounce", "Movie Night": "movie"
  };
  var extras = {
    "We set up": 40, "Extra referee hour": 40,
    "Popcorn supplies - up to 45 servings": 20,
    "Cotton candy supplies - up to 45 servings": 20,
    "Shaved ice syrups - up to 45 servings": 20
  };
  if (!selection || typeof selection !== "object" || typeof selection.rental !== "string" ||
      !Object.prototype.hasOwnProperty.call(main, selection.rental)) {
    throw new Error("This discount requires a priced rental. Contact us for a discounted custom quote.");
  }
  function list(value) {
    if (!Array.isArray(value) || value.length > 20 ||
        value.some(function(item) { return typeof item !== "string"; }) ||
        value.some(function(item, index) { return value.indexOf(item) !== index; })) {
      throw new Error("Review your rental selections before applying the discount.");
    }
    return value;
  }
  var cart = list(selection.cart), addons = list(selection.addons);
  var rental = 0, excluded = 0, keys = {};
  var players = "", service = "-";
  var base = main[selection.rental];
  if (base === "nerf") {
    var rentals = {"12": 180, "18": 250, "24": 320};
    var referees = {"12": 100, "18": 100, "24": 200};
    if (typeof selection.players !== "string" || !Object.prototype.hasOwnProperty.call(rentals, selection.players)) {
      throw new Error("For 25+ players, contact us for a discounted custom quote.");
    }
    if (selection.service !== "rental" && selection.service !== "referee") {
      throw new Error("Choose a valid Nerf service level.");
    }
    players = "Up to " + selection.players;
    service = selection.service === "referee" ? "Rental + Referee" : "Rental only";
    rental += rentals[selection.players];
    if (selection.service === "referee") excluded += referees[selection.players];
  } else if (base) {
    rental += catalog[base][0];
  }
  if (base) keys[base] = true;
  cart.forEach(function(key) {
    if (!Object.prototype.hasOwnProperty.call(catalog, key)) throw new Error("Unknown cart item.");
    rental += catalog[key][0]; keys[key] = true;
  });
  addons.forEach(function(label) {
    if (Object.prototype.hasOwnProperty.call(extras, label)) {
      excluded += extras[label];
    } else {
      var key = Object.keys(catalog).filter(function(k) { return catalog[k][1] === label; })[0];
      if (!key) throw new Error("Unknown add-on.");
      rental += catalog[key][0]; keys[key] = true;
    }
  });
  [
    ["Popcorn supplies - up to 45 servings", "Snack Bar"],
    ["Cotton candy supplies - up to 45 servings", "Cotton Candy"],
    ["Shaved ice syrups - up to 45 servings", "Shaved Ice"]
  ].forEach(function(pair) {
    if (addons.indexOf(pair[0]) !== -1 && addons.indexOf(pair[1]) === -1) {
      throw new Error("Supply packs require their matching machine selection.");
    }
  });
  if (!rental) throw new Error("Choose at least one rental before using the discount.");
  var rentalCents = rental * 100;
  var discountCents = promo.amountCents ? Math.min(promo.amountCents, rentalCents) :
    Math.round(rentalCents * promo.rate);
  return {
    code: codeKey, version: PARTY_PORCH_PROMO_VERSION, versions: promo.versions.slice(),
    rentalCents: rentalCents, excludedCents: excluded * 100,
    discountCents: discountCents, totalCents: rentalCents + excluded * 100 - discountCents,
    items: Object.keys(keys), players: players || "-", service: service,
    cart: cart.map(function(k) { return catalog[k][1]; }).join(", ") || "None"
  };
}
