// Equipment and historical fires are not restrictions. The provider separately
// verifies State forest tenure before applying the default State forest rule.
const noFires = /\bno (?:open |wood )?(?:camp ?fires?|fires?)\b(?! (?:pits?|places?))/;
const prohibition = /\b(?:camp ?fires?|fires?) (?:are |is )?(?:not (?:allowed|permitted|authorised)|prohibited|forbidden|banned)\b/;
const instruction = /\b(?:do not|never) (?:light|start|build) (?:an? )?(?:camp ?fires?|fires?)\b/;
const conditional = /\b(?:except|unless|during|from|between|when|outside|inside|within|in the hut|seasonal|winter|summer)\b/;
const restriction = /\b(?:only|must|except|unless|restrict\w*|ban(?:ned|s)?|prohibited|forbidden|not|never|no|closed|seasonal|permit required|cannot|limited|designated|regulations?|conditions apply|unavailable|illegal|disallowed)\b/;
const subject = /\b(?:camp ?fires?|fires?|fuel|gas|stoves?|flames?|charcoal|brazier|burning)\b/;
const facility = /\b(?:camp ?fire|fire) ?(?:place|pit)s?\b/g;

export function fireRule(description: string): "PROHIBITED" | "REVIEW" | "DEFAULT" {
  const text = description.toLowerCase().replace(/[-‐‑–—]/g, " ").replace(/\s+/g, " ");
  let review = false;
  for (const sentence of text.split(/[.!?;]/)) {
    if (noFires.test(sentence) || prohibition.test(sentence) || instruction.test(sentence)) {
      if (!conditional.test(sentence)) return "PROHIBITED";
      review = true;
    }
    if (!restriction.test(sentence)) continue;
    const remaining = sentence.replace(facility, "").replace(/\bwood fired (?:bbqs?|barbecues?)\b/g, "");
    if (subject.test(remaining) || (remaining !== sentence && /\b(?:only|must|prohibited|restricted|closed)\b/.test(sentence))) {
      review = true;
    }
  }
  return review ? "REVIEW" : "DEFAULT";
}
