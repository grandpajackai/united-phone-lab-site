/* United Phone Lab — tracking helpers, attribution, and quote-form delivery */
(function () {
  var cfg = window.UPL_CONFIG || {};
  var PHONE_DISPLAY = cfg.phoneDisplay || "(786) 575-2629";
  var PHONE_TEL = cfg.phoneTel || "+17865752629";
  var SMS_NUMBER = "+17865752629";
  var ATTR_KEY = "upl_attribution";
  var ATTR_PARAMS = [
    "gclid",
    "gbraid",
    "wbraid",
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content"
  ];
  var LEAD_TIMEOUT_MS = 20000;
  var formConversionFired = false;

  function $(sel, root) {
    return (root || document).querySelector(sel);
  }

  function $all(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function digitsOnly(value) {
    return String(value || "").replace(/\D/g, "");
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizePhone(value) {
    var digits = digitsOnly(value);
    if (digits.length === 11 && digits.charAt(0) === "1") digits = digits.slice(1);
    if (digits.length !== 10) return null;
    if (digits.charAt(0) === "0" || digits.charAt(0) === "1") return null;
    return {
      e164: "+1" + digits,
      national: digits,
      display: "(" + digits.slice(0, 3) + ") " + digits.slice(3, 6) + "-" + digits.slice(6)
    };
  }

  function activePhone() {
    return window.UPL_ACTIVE_PHONE || { display: PHONE_DISPLAY, tel: PHONE_TEL };
  }

  function lockSmsLinks() {
    $all('a[href^="sms:"]').forEach(function (el) {
      var href = el.getAttribute("href") || "";
      var queryIndex = href.indexOf("?");
      var query = queryIndex >= 0 ? href.slice(queryIndex) : "";
      el.setAttribute("href", "sms:" + SMS_NUMBER + query);
    });
  }

  function applyPhoneSwap(formatted, mobile) {
    var display = formatted || PHONE_DISPLAY;
    var tel = mobile || PHONE_TEL;
    if (tel && tel.indexOf("+") !== 0 && digitsOnly(tel).length === 10) {
      tel = "+1" + digitsOnly(tel);
    } else if (tel && tel.indexOf("+") !== 0 && digitsOnly(tel).length === 11) {
      tel = "+" + digitsOnly(tel);
    }
    $all("[data-phone-display]").forEach(function (el) {
      el.textContent = display;
    });
    $all('a[href^="tel:"]').forEach(function (el) {
      el.setAttribute("href", "tel:" + tel);
    });
    lockSmsLinks();
    window.UPL_ACTIVE_PHONE = { display: display, tel: tel };
  }

  window.UPL_APPLY_PHONE = applyPhoneSwap;
  if (window.UPL_PHONE_SWAP) {
    applyPhoneSwap(window.UPL_PHONE_SWAP.formatted, window.UPL_PHONE_SWAP.mobile);
  }

  function captureAttribution() {
    var existing = {};
    try {
      existing = JSON.parse(window.sessionStorage.getItem(ATTR_KEY) || "{}") || {};
    } catch (_) {
      existing = {};
    }

    var params = new URLSearchParams(window.location.search || "");
    var incoming = {};
    var hasNew = false;
    ATTR_PARAMS.forEach(function (key) {
      var val = params.get(key);
      if (val && String(val).trim()) {
        incoming[key] = String(val).trim().slice(0, 180);
        hasNew = true;
      }
    });

    var record = {};
    Object.keys(existing).forEach(function (k) {
      record[k] = existing[k];
    });
    Object.keys(incoming).forEach(function (k) {
      record[k] = incoming[k];
    });

    if (!record.landing_page || hasNew) {
      record.landing_page = window.location.pathname || "/";
    }
    if (!record.captured_at || hasNew) {
      record.captured_at = new Date().toISOString();
    }

    try {
      window.sessionStorage.setItem(ATTR_KEY, JSON.stringify(record));
    } catch (_) {}

    window.UPL_ATTRIBUTION = record;
    return record;
  }

  function currentPagePath() {
    return window.location.pathname || "/";
  }

  function smsHref(body) {
    return "sms:" + SMS_NUMBER + "?&body=" + encodeURIComponent(body || "");
  }

  function fireFormConversion() {
    if (formConversionFired) return;
    formConversionFired = true;
    if (typeof window.gtag !== "function") return;
    window.gtag("event", "conversion", {
      send_to: cfg.formConversionId || "AW-18084423908/ByqUCKX3yuccEOTRqa9D"
    });
  }

  function setStatus(box, kind, html) {
    if (!box) return;
    box.className = "form-status is-visible is-" + kind;
    box.innerHTML = html;
    applyPhoneSwap(activePhone().display, activePhone().tel);
  }

  function fallbackMessage(isEs, smsBody) {
    var phone = activePhone();
    var callLabel = isEs ? "Llamar " : "Call ";
    var textLabel = isEs ? "Enviar SMS" : "Send a text";
    var lead = isEs
      ? "No pudimos enviar tu solicitud en este momento. Llama o envía un mensaje de texto y te ayudamos."
      : "We could not send your request right now. Please call or text and we will help you.";
    return (
      "<p>" +
      lead +
      "</p>" +
      '<div class="form-status-actions">' +
      '<a class="btn btn-primary btn-sm" href="tel:' +
      phone.tel +
      '">' +
      callLabel +
      '<span data-phone-display>' +
      escapeHtml(phone.display) +
      "</span></a>" +
      '<a class="btn btn-dark btn-sm" data-fallback-sms href="' +
      smsHref(smsBody) +
      '">' +
      textLabel +
      "</a>" +
      "</div>"
    );
  }

  function successMessage(isEs, name) {
    var phone = activePhone();
    var safeName = escapeHtml(name);
    var callLine = isEs
      ? "Si necesitas ayuda ahora, llama al "
      : "If you need help now, call ";
    var thanks = isEs
      ? "Gracias" + (safeName ? ", " + safeName : "") + ". Recibimos tu solicitud. Te contactaremos al número que enviaste. "
      : "Thanks" + (safeName ? ", " + safeName : "") + ". We received your request and will contact you at the number you sent. ";
    return (
      "<p>" +
      thanks +
      callLine +
      '<a href="tel:' +
      phone.tel +
      '"><span data-phone-display>' +
      escapeHtml(phone.display) +
      "</span></a>.</p>"
    );
  }

  function spanishDeviceName(device) {
    var value = String(device || "");
    var names = {
      Phone: "Teléfono",
      Tablet: "Tableta",
      "Gaming console": "Consola",
      Laptop: "Laptop",
      Other: "Otro"
    };
    return names[value] || value;
  }

  function buildSmsBody(isEs, data) {
    data = data || {};
    if (isEs) {
      return (
        "Hola United Phone Lab, soy " +
        (data.name || "") +
        ". Necesito cotización: " +
        spanishDeviceName(data.device) +
        " " +
        (data.model || "") +
        " — " +
        (data.issue || "") +
        ". Tel: " +
        (data.phone || "")
      );
    }
    return (
      "Hi United Phone Lab, this is " +
      (data.name || "") +
      ". I need a quote: " +
      (data.device || "") +
      " " +
      (data.model || "") +
      " — " +
      (data.issue || "") +
      ". Phone: " +
      (data.phone || "")
    );
  }

  function isAppsScriptEndpoint(endpoint) {
    try {
      var host = new URL(endpoint, window.location.href).hostname;
      return host === "script.google.com" || host.slice(-18) === ".script.google.com";
    } catch (_) {
      return /script\.google\.com/i.test(endpoint);
    }
  }

  async function postLead(endpoint, payload) {
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (controller) controller.abort();
    }, LEAD_TIMEOUT_MS);

    try {
      var res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": isAppsScriptEndpoint(endpoint)
            ? "text/plain;charset=utf-8"
            : "application/json"
        },
        body: JSON.stringify(payload),
        mode: "cors",
        credentials: "omit",
        signal: controller ? controller.signal : undefined
      });
      if (!res.ok) throw new Error("bad_status");
      var text = await res.text();
      var json;
      try {
        json = JSON.parse(text);
      } catch (_) {
        throw new Error("non_json");
      }
      if (!json || (json.ok !== true && json.success !== true)) {
        throw new Error("rejected");
      }
      return true;
    } finally {
      clearTimeout(timer);
    }
  }

  function readForm(form) {
    var data = {};
    $all("input, select, textarea", form).forEach(function (el) {
      if (!el.name) return;
      if (el.type === "checkbox") data[el.name] = el.checked;
      else data[el.name] = (el.value || "").trim();
    });
    return data;
  }

  function initIssueChips(form) {
    var chips = $all("[data-issue-chip]", form);
    var issueField = form.querySelector('[name="issue"]');
    if (!chips.length || !issueField) return;
    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        chips.forEach(function (c) {
          c.classList.remove("selected");
        });
        chip.classList.add("selected");
        issueField.value = chip.getAttribute("data-issue-chip") || chip.textContent.trim();
        issueField.dispatchEvent(new Event("change", { bubbles: true }));
      });
    });
  }

  function initQuoteForm(form, attr) {
    var isEs = form.getAttribute("data-lang") === "es" || document.documentElement.lang === "es";
    var status = form.parentNode.querySelector("[data-form-status]");
    var submitBtn = form.querySelector('[type="submit"]');
    var smsLink = form.querySelector("[data-sms-link]");
    var modelField = form.querySelector('[name="model"]');
    var modelRequired = !modelField || modelField.required;

    initIssueChips(form);

    function currentDraft() {
      var raw = readForm(form);
      return {
        name: raw.name || "",
        phone: raw.phone || "",
        device: raw.device || form.getAttribute("data-default-device") || "",
        model: raw.model || "",
        issue: raw.issue || "",
        service_option: raw.service_option || ""
      };
    }

    function refreshSms() {
      if (!smsLink) return;
      smsLink.setAttribute("href", smsHref(buildSmsBody(isEs, currentDraft())));
    }

    form.addEventListener("input", refreshSms);
    form.addEventListener("change", refreshSms);
    refreshSms();

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var raw = readForm(form);
      var phone = normalizePhone(raw.phone);
      var draft = currentDraft();
      var smsBody = buildSmsBody(isEs, {
        name: draft.name,
        phone: phone ? phone.display : draft.phone,
        device: draft.device,
        model: draft.model,
        issue: draft.issue
      });

      if (raw.company_website) {
        setStatus(status, "error", fallbackMessage(isEs, smsBody));
        return;
      }

      if (!draft.name) {
        setStatus(status, "error", "<p>" + (isEs ? "Escribe tu nombre." : "Please enter your name.") + "</p>");
        return;
      }

      if (!phone) {
        setStatus(
          status,
          "error",
          "<p>" +
            (isEs
              ? "Escribe un número de teléfono válido de 10 dígitos."
              : "Please enter a valid 10-digit phone number.") +
            "</p>"
        );
        return;
      }

      if (!draft.device || !draft.model || !draft.issue) {
        setStatus(
          status,
          "error",
          "<p>" +
            (isEs
              ? "Completa el dispositivo, modelo y qué le pasa."
              : "Please complete the device, model, and what's wrong.") +
            "</p>"
        );
        return;
      }

      var payload = {
        name: draft.name,
        phone: phone.e164,
        phone_display: phone.display,
        device: draft.device,
        model: draft.model,
        issue: draft.issue,
        service_option: draft.service_option || "",
        page: currentPagePath(),
        landing_page: attr.landing_page || currentPagePath(),
        gclid: attr.gclid || "",
        gbraid: attr.gbraid || "",
        wbraid: attr.wbraid || "",
        utm_source: attr.utm_source || "",
        utm_medium: attr.utm_medium || "",
        utm_campaign: attr.utm_campaign || "",
        utm_term: attr.utm_term || "",
        utm_content: attr.utm_content || "",
        submitted_at: new Date().toISOString(),
        language: isEs ? "es" : "en"
      };

      var endpoint = String(cfg.leadEndpoint || "").trim();
      if (!endpoint) {
        setStatus(status, "error", fallbackMessage(isEs, smsBody));
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.dataset.originalLabel = submitBtn.textContent;
        submitBtn.textContent = isEs ? "Enviando…" : "Sending…";
      }
      setStatus(status, "pending", "<p>" + (isEs ? "Enviando tu solicitud…" : "Sending your request…") + "</p>");

      try {
        await postLead(endpoint, payload);
        fireFormConversion();
        setStatus(status, "success", successMessage(isEs, draft.name));
        form.reset();
        var deviceField = form.querySelector('[name="device"]');
        var defaultDevice = form.getAttribute("data-default-device") || "";
        if (deviceField && defaultDevice) {
          deviceField.value = defaultDevice;
        }
        var modelField = form.querySelector('[name="model"]');
        if (modelField && modelField.defaultValue) {
          modelField.value = modelField.defaultValue;
        }
        refreshSms();
      } catch (_) {
        setStatus(status, "error", fallbackMessage(isEs, smsBody));
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = submitBtn.dataset.originalLabel || submitBtn.textContent;
        }
      }
    });
  }

  function ga4Id() {
    var id = String(cfg.ga4MeasurementId || "").trim();
    return id.indexOf("G-") === 0 ? id : "";
  }

  function maybeLoadGa4() {
    var id = ga4Id();
    if (!id || typeof window.gtag !== "function") return;
    window.gtag("config", id);
  }

  function smsHrefWithoutQuery(href) {
    var value = String(href || "");
    var queryIndex = value.indexOf("?");
    return queryIndex >= 0 ? value.slice(0, queryIndex) : value;
  }

  function trackTextClick(href) {
    var id = ga4Id();
    if (!id || typeof window.gtag !== "function") return;
    window.gtag("event", "text_click", {
      send_to: id,
      link_url: smsHrefWithoutQuery(href),
      page_path: currentPagePath()
    });
  }

  function initMobileNav() {
    var toggle = $(".nav-toggle");
    var nav = $("#site-nav");
    if (!toggle || !nav) return;
    var isEs = document.documentElement.lang === "es";

    function setOpen(open) {
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute(
        "aria-label",
        open ? (isEs ? "Cerrar menú" : "Close menu") : isEs ? "Abrir menú" : "Open menu"
      );
      document.body.classList.toggle("nav-open", open);
    }

    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("a")) setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setOpen(false);
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 980) setOpen(false);
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    maybeLoadGa4();
    initMobileNav();
    lockSmsLinks();
    document.addEventListener("click", function (e) {
      var link = e.target.closest && e.target.closest('a[href^="sms:"]');
      if (!link) return;
      trackTextClick(link.getAttribute("href") || "");
    });
    var attr = captureAttribution();
    $all("[data-quote-form]").forEach(function (form) {
      initQuoteForm(form, attr);
    });
    $all("[data-year]").forEach(function (el) {
      el.textContent = String(new Date().getFullYear());
    });
  });
})();
