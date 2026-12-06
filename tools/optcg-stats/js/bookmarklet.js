// The "get my token" bookmarklet. Run on bandai-tcg-plus.com, it finds the logged-in player's Session
// Token in that site's storage and opens this page with it in the URL fragment, which never reaches a
// server. The storage key is not documented, so it tries the likeliest keys first, then any key
// mentioning "token", looking inside JSON values too.
(function (ns) {
  function source(targetUrl, msg) {
    const body = function (TARGET, MSG) {
      if (!/(^|\.)bandai-tcg-plus\.com$/.test(location.hostname)) {
        alert(MSG.wrongSite);
        return;
      }
      var EXACT = /^(user_?token|token|x-authentication|access_?token)$/i;
      function parse(value) {
        if (typeof value !== "string") return value;
        try {
          return JSON.parse(value);
        } catch (e) {
          return value;
        }
      }
      function dig(container, depth) {
        container = parse(container);
        if (depth > 4 || !container || typeof container !== "object") return null;
        var keys = Object.keys(container);
        for (var pass = 0; pass < 2; pass++) {
          for (var i = 0; i < keys.length; i++) {
            if (!(pass === 0 ? EXACT.test(keys[i]) : /token/i.test(keys[i]))) continue;
            var value = parse(container[keys[i]]);
            if (typeof value === "string" && value.length >= 16) return value;
            var inside = dig(value, depth + 1);
            if (inside) return inside;
          }
        }
        for (var j = 0; j < keys.length; j++) {
          var nested = dig(container[keys[j]], depth + 1);
          if (nested) return nested;
        }
        return null;
      }
      function scan(storage) {
        var all = {};
        for (var i = 0; i < storage.length; i++) all[storage.key(i)] = storage.getItem(storage.key(i));
        return dig(all, 0);
      }
      var token = scan(localStorage) || scan(sessionStorage);
      if (!token) {
        alert(MSG.notFound);
        return;
      }
      location.href = TARGET + "#token=" + encodeURIComponent(token);
    };
    return "(" + body.toString() + ")(" + JSON.stringify(targetUrl) + "," + JSON.stringify(msg) + ")";
  }

  const MESSAGES = {
    en: {
      wrongSite: "OPTCG Stats: open Bandai TCG+ (www.bandai-tcg-plus.com), log in, and click this bookmark there.",
      notFound: "OPTCG Stats: no token found. Are you logged in? If you are, paste the token by hand on the OPTCG Stats page.",
    },
    pt: {
      wrongSite: "OPTCG Stats: abra o Bandai TCG+ (www.bandai-tcg-plus.com), faça login e clique neste favorito lá.",
      notFound: "OPTCG Stats: nenhum token encontrado. Você está logado? Se estiver, cole o token manualmente na página do OPTCG Stats.",
    },
  };

  // href for the bookmarklet link. "%" must not appear raw: browsers percent-decode javascript: URLs.
  function href(targetUrl, lang) {
    const code = source(targetUrl, MESSAGES[lang] || MESSAGES.en);
    return "javascript:" + code.replace(/%/g, "%25").replace(/\s*\n\s*/g, " ");
  }

  ns.bookmarklet = { href };
})(window.OPTCGStats);
