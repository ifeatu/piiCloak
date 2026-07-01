// piiCloak core: pure detection, tokenization, and restore.
// No DOM, no network. Safe to import in a browser (attaches window.piiCore)
// or in node (module.exports). Name detection lives in app.js because it
// needs the compromise library; everything here is deterministic and testable.
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.piiCore = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Luhn check for candidate card numbers.
  function luhnValid(raw) {
    var digits = String(raw).replace(/[^0-9]/g, "");
    if (digits.length < 13 || digits.length > 16) return false;
    var sum = 0;
    var alt = false;
    for (var i = digits.length - 1; i >= 0; i--) {
      var d = digits.charCodeAt(i) - 48;
      if (alt) {
        d *= 2;
        if (d > 9) d -= 9;
      }
      sum += d;
      alt = !alt;
    }
    return sum % 10 === 0;
  }

  // Structured detectors, ordered by precision. Higher-precision patterns
  // claim their character span first so lower-precision ones (ACCT) skip it.
  // Each detector: type, regex (global), optional validate(matchText).
  var STRUCTURED = [
    {
      type: "EMAIL",
      confidence: "high",
      re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g
    },
    {
      type: "IBAN",
      confidence: "high",
      re: /\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/g
    },
    {
      type: "IP",
      confidence: "high",
      re: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g
    },
    {
      type: "SSN",
      confidence: "high",
      re: /\b\d{3}-\d{2}-\d{4}\b/g
    },
    {
      type: "EIN",
      confidence: "high",
      re: /\b\d{2}-\d{7}\b/g
    },
    {
      type: "CARD",
      confidence: "high",
      re: /\b(?:\d[ -]?){13,16}\b/g,
      validate: luhnValid
    },
    {
      type: "PHONE",
      confidence: "high",
      re: /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g
    },
    {
      // Standalone digit runs of length 8+ not already claimed. Lower confidence.
      type: "ACCT",
      confidence: "low",
      re: /\b\d{8,}\b/g
    }
  ];

  function overlaps(claimed, start, end) {
    for (var i = 0; i < claimed.length; i++) {
      if (start < claimed[i][1] && end > claimed[i][0]) return true;
    }
    return false;
  }

  // Detect structured PII. Returns array of {type, value, index, confidence}.
  // `claimed` may be seeded with pre-claimed spans (e.g. term matches).
  function detectStructured(text, claimed) {
    claimed = claimed || [];
    var items = [];
    for (var s = 0; s < STRUCTURED.length; s++) {
      var det = STRUCTURED[s];
      det.re.lastIndex = 0;
      var m;
      while ((m = det.re.exec(text)) !== null) {
        var value = m[0];
        var start = m.index;
        var end = start + value.length;
        if (m[0].length === 0) {
          det.re.lastIndex++;
          continue;
        }
        if (overlaps(claimed, start, end)) continue;
        if (det.validate && !det.validate(value)) continue;
        claimed.push([start, end]);
        items.push({
          type: det.type,
          value: value,
          index: start,
          confidence: det.confidence
        });
      }
    }
    return items;
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  // Detect user term-list hits: whole-word, case-insensitive, longest first.
  function detectTerms(text, terms, claimed) {
    claimed = claimed || [];
    var items = [];
    var cleaned = (terms || [])
      .map(function (t) {
        return t.trim();
      })
      .filter(function (t) {
        return t.length > 0;
      })
      .sort(function (a, b) {
        return b.length - a.length;
      });
    for (var i = 0; i < cleaned.length; i++) {
      var term = cleaned[i];
      var re = new RegExp("(?:^|\\W)(" + escapeRegExp(term) + ")(?=\\W|$)", "gi");
      var m;
      while ((m = re.exec(text)) !== null) {
        var value = m[1];
        var start = m.index + m[0].length - value.length;
        var end = start + value.length;
        if (overlaps(claimed, start, end)) {
          re.lastIndex = m.index + 1;
          continue;
        }
        claimed.push([start, end]);
        items.push({
          type: "TERM",
          value: value,
          index: start,
          confidence: "high"
        });
        re.lastIndex = end;
      }
    }
    return items;
  }

  // Vault: reversible map between original values and placeholders.
  function makeVault() {
    return { byValue: {}, byPlaceholder: {}, counters: {} };
  }

  function placeholderFor(vault, type, value) {
    if (Object.prototype.hasOwnProperty.call(vault.byValue, value)) {
      return vault.byValue[value];
    }
    vault.counters[type] = (vault.counters[type] || 0) + 1;
    var ph = "[[" + type + "_" + vault.counters[type] + "]]";
    vault.byValue[value] = ph;
    vault.byPlaceholder[ph] = value;
    return ph;
  }

  function replaceAll(haystack, needle, replacement) {
    return haystack.split(needle).join(replacement);
  }

  // Apply redaction: assign stable placeholders (first-seen order per type),
  // then replace each unique value globally, longest value first.
  function applyRedaction(text, items, vault) {
    vault = vault || makeVault();
    var ordered = items.slice().sort(function (a, b) {
      return a.index - b.index;
    });
    for (var i = 0; i < ordered.length; i++) {
      placeholderFor(vault, ordered[i].type, ordered[i].value);
    }
    var seen = {};
    var values = [];
    for (var j = 0; j < items.length; j++) {
      if (!seen[items[j].value]) {
        seen[items[j].value] = true;
        values.push(items[j].value);
      }
    }
    values.sort(function (a, b) {
      return b.length - a.length;
    });
    var out = text;
    for (var k = 0; k < values.length; k++) {
      var v = values[k];
      out = replaceAll(out, v, vault.byValue[v]);
    }
    return { text: out, vault: vault };
  }

  // Restore: swap placeholders back to originals, longest placeholder first.
  function restore(text, vault) {
    var phs = Object.keys(vault.byPlaceholder).sort(function (a, b) {
      return b.length - a.length;
    });
    var out = text;
    for (var i = 0; i < phs.length; i++) {
      out = replaceAll(out, phs[i], vault.byPlaceholder[phs[i]]);
    }
    return out;
  }

  function serializeVault(vault) {
    var pairs = [];
    for (var value in vault.byValue) {
      if (Object.prototype.hasOwnProperty.call(vault.byValue, value)) {
        pairs.push([value, vault.byValue[value]]);
      }
    }
    return { pairs: pairs };
  }

  function deserializeVault(obj) {
    var vault = makeVault();
    if (!obj || !obj.pairs) return vault;
    for (var i = 0; i < obj.pairs.length; i++) {
      var value = obj.pairs[i][0];
      var ph = obj.pairs[i][1];
      vault.byValue[value] = ph;
      vault.byPlaceholder[ph] = value;
      var m = /^\[\[([A-Z]+)_(\d+)\]\]$/.exec(ph);
      if (m) {
        var type = m[1];
        var n = parseInt(m[2], 10);
        if (!vault.counters[type] || vault.counters[type] < n) {
          vault.counters[type] = n;
        }
      }
    }
    return vault;
  }

  return {
    luhnValid: luhnValid,
    detectStructured: detectStructured,
    detectTerms: detectTerms,
    makeVault: makeVault,
    placeholderFor: placeholderFor,
    applyRedaction: applyRedaction,
    restore: restore,
    serializeVault: serializeVault,
    deserializeVault: deserializeVault
  };
});
