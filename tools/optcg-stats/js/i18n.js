// Translations for OPTCG Stats. Exposes $t() and <lang-switch> to the Vue app.
// The language preference is shared with the rest of the site (same localStorage key).
(function (ns) {
  const LANG_KEY = "siteLang";
  const LOCALES = { en: "en-US", pt: "pt-BR" };

  const messages = {
    en: {
      "lang.label": "Language",
      "app.title": "OPTCG Stats",
      "app.intro": "Your One Piece Card Game record from Bandai TCG+: event history, win rate and head-to-head.",
      "footer.github": "flaviold on GitHub",

      "warning.title": "Unofficial tool. Read before using.",
      "warning.unofficial": "Not made by or affiliated with Bandai. It uses Bandai TCG+'s undocumented API, which can change or stop working at any time.",
      "warning.token": "Your session token gives full access to your Bandai TCG+ account. This page sends it only to Bandai's own servers, keeps it in memory only and forgets it when you close the tab. Never share it with anyone.",
      "warning.ban": "Automated use of the API may go against Bandai's terms. There is a risk, however small, that your account gets suspended. Use at your own risk.",

      "token.title": "Update your stats",
      "token.intro": "Each update needs your Bandai TCG+ session token. It is not saved: you'll give it again next time.",
      "token.bookmarkletTitle": "Easiest way (computer)",
      "token.bookmarkletStep1": "Drag this button to your bookmarks bar:",
      "token.bookmarkletButton": "OPTCG Stats: get my token",
      "token.bookmarkletStep2": "Log in at Bandai TCG+ and, on that site, click the bookmark. It brings you back here and starts the update.",
      "token.openTcgPlus": "Open Bandai TCG+",
      "token.bookmarkletNoDrag": "Click-and-drag it; a plain click does nothing here.",
      "token.manualTitle": "Or paste it by hand",
      "token.manualHelp": "Logged in at Bandai TCG+, open the developer tools (F12) → Network, reload the page, select a request to api.bandai-tcg-plus.com and copy the value of its X-Authentication header.",
      "token.label": "Session token",
      "token.placeholder": "Paste your token",
      "token.submit": "Update",

      "progress.listing": "Getting your event list…",
      "progress.fetching": "Getting event {done} of {total}…",
      "progress.stop": "Stop",

      "status.updatedAt": "Last updated {when}.",
      "status.neverUpdated": "No data yet. Update to get your record.",
      "status.done": "Done: {n} event(s) updated.",
      "status.upToDate": "Already up to date: no new events.",
      "status.stopped": "Stopped: {done} of {total} events updated. Update again to fetch the rest.",
      "status.storageFull": "Your browser couldn't save all the data, so part of it won't be here next time.",
      "status.clear": "Delete my data",
      "status.cleared": "Your saved data was deleted from this browser.",
      "status.clearConfirm": "Delete the stats saved in this browser?",

      "error.auth": "Bandai TCG+ refused the token: it may be wrong or expired. Log in at Bandai TCG+ again and get a new one. Your saved data was kept.",
      "error.network": "Couldn't reach Bandai TCG+. Check your connection and try again.",
      "error.api": "Bandai TCG+ answered with an error ({code}). Try again later: the unofficial API may have changed.",
      "error.emptyToken": "Paste your token first.",

      "summary.title": "Summary",
      "summary.winRate": "Win rate",
      "summary.record": "Wins – losses",
      "summary.matches": "Matches",
      "summary.events": "Events",
      "summary.ignored": "{n} event(s) without matches ignored (entered but not played).",
      "summary.byes": "Byes don't count as matches.",

      "events.title": "Event history",
      "events.date": "Date",
      "events.event": "Event",
      "events.store": "Store",
      "events.result": "W–L",
      "events.placement": "Place",
      "events.leader": "Leader",
      "events.byes": "{n} bye(s)",
      "events.unnamed": "Event #{id}",
      "events.count": "{n} event(s)",

      "h2h.title": "Head-to-head",
      "h2h.intro": "Your record against each opponent. Click a column header to sort.",
      "h2h.matches": "Matches",
      "h2h.opponent": "Opponent",
      "h2h.memberNumber": "Member number",
      "h2h.record": "W–L",
      "h2h.winRate": "Win rate",
      "h2h.unknown": "Unknown",
      "h2h.showAll": "Show all {n}",
      "h2h.showLess": "Show fewer",
      "h2h.count": "{n} opponent(s)",
    },
    pt: {
      "lang.label": "Idioma",
      "app.title": "OPTCG Stats",
      "app.intro": "Seu histórico de One Piece Card Game no Bandai TCG+: eventos, taxa de vitória e retrospecto contra oponentes.",
      "footer.github": "flaviold no GitHub",

      "warning.title": "Ferramenta não oficial. Leia antes de usar.",
      "warning.unofficial": "Não é feita pela Bandai nem tem ligação com ela. Usa a API não documentada do Bandai TCG+, que pode mudar ou parar de funcionar a qualquer momento.",
      "warning.token": "Seu token de sessão dá acesso total à sua conta do Bandai TCG+. Esta página o envia só para os servidores da própria Bandai, guarda só em memória e o esquece quando você fecha a aba. Nunca o compartilhe com ninguém.",
      "warning.ban": "O uso automatizado da API pode contrariar os termos da Bandai. Existe um risco, ainda que pequeno, de sua conta ser suspensa. Use por sua conta e risco.",

      "token.title": "Atualizar suas estatísticas",
      "token.intro": "Cada atualização precisa do seu token de sessão do Bandai TCG+. Ele não é salvo: você vai informá-lo de novo na próxima vez.",
      "token.bookmarkletTitle": "Jeito mais fácil (computador)",
      "token.bookmarkletStep1": "Arraste este botão para a barra de favoritos:",
      "token.bookmarkletButton": "OPTCG Stats: pegar meu token",
      "token.bookmarkletStep2": "Entre no Bandai TCG+ e, nesse site, clique no favorito. Ele traz você de volta para cá e começa a atualização.",
      "token.openTcgPlus": "Abrir o Bandai TCG+",
      "token.bookmarkletNoDrag": "Clique e arraste; um clique simples aqui não faz nada.",
      "token.manualTitle": "Ou cole manualmente",
      "token.manualHelp": "Logado no Bandai TCG+, abra as ferramentas de desenvolvedor (F12) → Rede (Network), recarregue a página, selecione uma requisição para api.bandai-tcg-plus.com e copie o valor do cabeçalho X-Authentication.",
      "token.label": "Token de sessão",
      "token.placeholder": "Cole seu token",
      "token.submit": "Atualizar",

      "progress.listing": "Buscando sua lista de eventos…",
      "progress.fetching": "Buscando evento {done} de {total}…",
      "progress.stop": "Parar",

      "status.updatedAt": "Atualizado em {when}.",
      "status.neverUpdated": "Ainda sem dados. Atualize para buscar seu histórico.",
      "status.done": "Pronto: {n} evento(s) atualizado(s).",
      "status.upToDate": "Já está tudo atualizado: nenhum evento novo.",
      "status.stopped": "Interrompido: {done} de {total} eventos atualizados. Atualize de novo para buscar o resto.",
      "status.storageFull": "Seu navegador não conseguiu salvar todos os dados, então parte deles não estará aqui da próxima vez.",
      "status.clear": "Apagar meus dados",
      "status.cleared": "Seus dados salvos foram apagados deste navegador.",
      "status.clearConfirm": "Apagar as estatísticas salvas neste navegador?",

      "error.auth": "O Bandai TCG+ recusou o token: ele pode estar errado ou expirado. Entre no Bandai TCG+ de novo e pegue um novo. Seus dados salvos foram mantidos.",
      "error.network": "Não foi possível acessar o Bandai TCG+. Verifique sua conexão e tente de novo.",
      "error.api": "O Bandai TCG+ respondeu com um erro ({code}). Tente mais tarde: a API não oficial pode ter mudado.",
      "error.emptyToken": "Cole seu token primeiro.",

      "summary.title": "Resumo",
      "summary.winRate": "Taxa de vitória",
      "summary.record": "Vitórias – derrotas",
      "summary.matches": "Partidas",
      "summary.events": "Eventos",
      "summary.ignored": "{n} evento(s) sem partidas ignorado(s) (inscrição sem jogar).",
      "summary.byes": "Byes não contam como partidas.",

      "events.title": "Histórico de eventos",
      "events.date": "Data",
      "events.event": "Evento",
      "events.store": "Loja",
      "events.result": "V–D",
      "events.placement": "Posição",
      "events.leader": "Leader",
      "events.byes": "{n} bye(s)",
      "events.unnamed": "Evento #{id}",
      "events.count": "{n} evento(s)",

      "h2h.title": "Contra cada oponente",
      "h2h.intro": "Seu retrospecto contra cada oponente. Clique no cabeçalho de uma coluna para ordenar.",
      "h2h.matches": "Partidas",
      "h2h.opponent": "Oponente",
      "h2h.memberNumber": "Número de membro",
      "h2h.record": "V–D",
      "h2h.winRate": "Taxa de vitória",
      "h2h.unknown": "Desconhecido",
      "h2h.showAll": "Mostrar todos os {n}",
      "h2h.showLess": "Mostrar menos",
      "h2h.count": "{n} oponente(s)",
    },
  };

  function detectLang() {
    try {
      const stored = localStorage.getItem(LANG_KEY);
      if (stored in messages) return stored;
    } catch (e) {
      // Storage unavailable: fall back to the browser language.
    }
    const preferred = navigator.languages || [navigator.language || ""];
    return preferred.some((l) => l.toLowerCase().startsWith("pt")) ? "pt" : "en";
  }

  const state = Vue.reactive({ lang: detectLang() });

  function t(key, params = {}) {
    const text = messages[state.lang][key] ?? messages.en[key] ?? key;
    return text.replace(/\{(\w+)\}/g, (_, name) => params[name] ?? "");
  }

  function setLang(lang) {
    if (!(lang in messages) || lang === state.lang) return;
    state.lang = lang;
    if (ns.track) ns.track("language-changed", { lang });
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch (e) {
      // Not persisted; the choice still applies to this page.
    }
  }

  const locale = () => LOCALES[state.lang];

  const LangSwitch = {
    template: `
      <div class="lang-switch" role="group" :aria-label="$t('lang.label')">
        <button v-for="lang in ['en', 'pt']" :key="lang" type="button"
                :class="{ active: $i18n.lang === lang }" :aria-pressed="$i18n.lang === lang"
                @click="setLang(lang)">{{ lang.toUpperCase() }}</button>
      </div>`,
    methods: { setLang },
  };

  // titleKey: message used for document.title, kept in sync with the language.
  function plugin(titleKey) {
    return {
      install(app) {
        app.config.globalProperties.$t = t;
        app.config.globalProperties.$i18n = state;
        app.component("lang-switch", LangSwitch);
        Vue.watchEffect(() => {
          document.documentElement.lang = locale();
          if (titleKey) document.title = t(titleKey);
        });
      },
    };
  }

  ns.i18n = { t, setLang, locale, plugin, state };
})(window.OPTCGStats);
