(function () {
  "use strict";
  var app = document.getElementById("app");
  var LEVELS = [
    { key: "mild",  label: "🌶️ Mild" },
    { key: "spicy", label: "🌶️🌶️ Spicy" },
    { key: "hot",   label: "🌶️🌶️🌶️ Hot" }
  ];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  // Challenge text: 3/4 is drawn as a stacked fraction, [bar 3/4] as a shaded bar.
  function rich(s) {
    return esc(s).replace(/\[bar (\d+)\/(\d+)\]/g, function (_, n, d) {
      var cells = "";
      for (var i = 0; i < +d; i++) cells += "<i" + (i < +n ? ' class="on"' : "") + "></i>";
      return '<span class="bar" role="img" aria-label="bar with ' + d + " equal parts, " + n + ' shaded">' + cells + "</span>";
    }).replace(/(\d+)\/(\d+|\?)/g, '<span class="frac" role="img" aria-label="$1 over $2"><span>$1</span><span>$2</span></span>');
  }
  // A challenge is either a string or a list of strings (shown as bullet steps; "- " indents one).
  function body(c) {
    if (Array.isArray(c)) return "<ul>" + c.map(function (x) {
      return x.indexOf("- ") === 0 ? '<li class="sub-item">' + rich(x.slice(2)) + "</li>" : "<li>" + rich(x) + "</li>";
    }).join("") + "</ul>";
    return "<p>" + rich(c) + "</p>";
  }
  function link(path) { return location.origin + path; }

  function currentWeek(weeks) {
    var now = new Date(), two = function (n) { return (n < 10 ? "0" : "") + n; };
    var today = now.getFullYear() + "-" + two(now.getMonth() + 1) + "-" + two(now.getDate());
    var sorted = weeks.slice().sort(function (a, b) { return a.start < b.start ? -1 : 1; });
    var pick = sorted[0];
    sorted.forEach(function (w) { if (w.start <= today) pick = w; });
    return pick;
  }

  // ---- Who is working? The name is kept on this device and checked again after an hour,
  // so the next child on a shared iPad doesn't save under the last child's name.
  var NAME_KEY = "pupil", HOUR = 60 * 60 * 1000;
  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }
  function tidyName(s) { return s.normalize("NFC").trim().replace(/\s+/g, " "); }
  function showName(s) {
    return s.toLowerCase().replace(/(^|[\s-])(\S)/g, function (_, gap, c) { return gap + c.toUpperCase(); });
  }
  function validName(s) { return /^[\p{L}\p{M}][\p{L}\p{M}' .-]{0,29}$/u.test(s); }
  var pupil = "";

  function withPupil(next) {
    var saved = read(NAME_KEY, null);
    if (saved && Date.now() - saved.at < HOUR) return start(saved.name);
    if (saved) {
      app.innerHTML = '<section class="who"><h1>Are you ' + esc(saved.name) + '?</h1><button class="big-btn" id="yes">Yes, that\'s me!</button>' +
        '<button class="big-btn plain" id="no">No, I\'m someone else</button></section>';
      document.getElementById("yes").onclick = function () { start(saved.name); };
      document.getElementById("no").onclick = ask;
      return;
    }
    ask();

    function ask() {
      app.innerHTML = '<form class="who"><h1>👋 Hello! What\'s your name?</h1>' +
        '<p class="sub">Type your first name. If someone in your class has the same name, add the first letter of your surname.</p>' +
        '<label for="name">My name is</label><input id="name" maxlength="30" autocomplete="off" autocapitalize="words" spellcheck="false">' +
        '<p class="error" role="alert"></p><button class="big-btn">Let\'s go!</button></form>';
      var input = document.getElementById("name");
      input.focus();
      app.querySelector("form").onsubmit = function (e) {
        e.preventDefault();
        var name = tidyName(input.value);
        if (!validName(name)) { app.querySelector(".error").textContent = "Please type your name using letters."; return; }
        start(showName(name));
      };
    }
    function start(name) {
      pupil = name;
      write(NAME_KEY, { name: name, at: Date.now() });
      next();
      var bar = document.createElement("p");
      bar.className = "who-bar";
      bar.innerHTML = "<span>👋 <b>" + esc(name) + '</b></span><button type="button">Not you?</button>';
      bar.querySelector("button").onclick = function () { localStorage.removeItem(NAME_KEY); location.reload(); };
      app.insertBefore(bar, app.firstChild);
      flush();
    }
  }

  // ---- Finished challenges. Ticks show straight away; anything not sent yet waits on the
  // device and is sent again the next time a page opens or the internet comes back.
  function doneKey(name, lesson, level) { return "done:" + name.toLowerCase() + ":" + lesson + ":" + level; }
  function isDone(lesson, level) { return read(doneKey(pupil, lesson, level), 0) === 1; }
  function setDone(lesson, level, on) {
    write(NAME_KEY, { name: pupil, at: Date.now() });
    var key = doneKey(pupil, lesson, level);
    if (on) write(key, 1); else try { localStorage.removeItem(key); } catch (e) {}
    var waiting = read("waiting", {});
    waiting[key] = { name: pupil, lesson: lesson, level: level, done: on };
    write("waiting", waiting);
    return flush();
  }
  var sending = Promise.resolve(true);
  function flush() {
    sending = sending.then(function () {
      var waiting = read("waiting", {});
      return Object.keys(waiting).reduce(function (chain, key) {
        return chain.then(function (ok) {
          var sent = JSON.stringify(waiting[key]);
          return fetch("/api/progress", { method: "POST", headers: { "content-type": "application/json" }, body: sent })
            .then(function (r) {
              if (!r.ok && r.status !== 400) return false;
              var latest = read("waiting", {});
              if (JSON.stringify(latest[key]) === sent) { delete latest[key]; write("waiting", latest); }
              return ok && r.ok;
            }, function () { return false; });
        });
      }, Promise.resolve(true));
    });
    return sending;
  }
  window.addEventListener("online", flush);

  // ---- Pupil pages: subject, then lesson, then challenge level.
  function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-"); }
  function subjectPath(week, subject) { return "/w/" + week.id + "/" + slug(subject); }
  function card(href, emoji, title, small) {
    return '<li><a class="lesson-link" href="' + esc(href) + '"><span class="emoji">' + esc(emoji || "⭐") +
      "</span><span><b>" + esc(title) + "</b><small>" + small + "</small></span></a></li>";
  }
  function doneCount(lessons) {
    var n = 0;
    lessons.forEach(function (l) { LEVELS.forEach(function (lv) { if (isDone(l.id, lv.key)) n++; }); });
    return n ? " · ✅ " + n + " done" : "";
  }

  function renderWeek(data, week) {
    if (!week) { app.innerHTML = '<p class="empty">No challenges yet. Check back soon!</p>'; return; }
    document.title = week.title + " – Challenge Time!";
    var others = data.weeks.filter(function (w) { return w !== week; })
      .sort(function (a, b) { return a.start < b.start ? 1 : -1; }).slice(0, 6);
    var subjects = [];
    week.lessons.forEach(function (l) { if (subjects.indexOf(l.subject) < 0) subjects.push(l.subject); });
    app.innerHTML =
      "<h1>" + esc(week.title) + "</h1>" +
      '<p class="sub">Which subject are you doing?</p>' +
      '<ul class="lesson-list">' + subjects.map(function (s) {
        var ls = week.lessons.filter(function (l) { return l.subject === s; });
        return card(subjectPath(week, s), ls[0].emoji, s, ls.length + (ls.length === 1 ? " lesson" : " lessons") + doneCount(ls));
      }).join("") + "</ul>" +
      (others.length ? "<h2>Other weeks</h2><div class=\"nav\">" + others.map(function (w) {
        return '<a class="pill" href="/w/' + esc(w.id) + '">' + esc(w.title) + "</a>";
      }).join("") + "</div>" : "");
  }

  function renderSubject(week, lessons) {
    document.title = lessons[0].subject + " – Challenge Time!";
    app.innerHTML = "<h1>" + esc(lessons[0].emoji || "⭐") + " " + esc(lessons[0].subject) + "</h1>" +
      '<p class="sub">Which lesson are you doing?</p>' +
      '<ul class="lesson-list">' + lessons.map(function (l) {
        return card("/l/" + l.id, l.emoji, l.title, esc(l.day || "") + doneCount([l]));
      }).join("") + "</ul>" +
      '<div class="nav"><a class="pill" href="/w/' + esc(week.id) + '">← All subjects</a></div>';
  }

  function renderLesson(data, id) {
    var week, lesson;
    data.weeks.forEach(function (w) { w.lessons.forEach(function (l) { if (l.id === id) { week = w; lesson = l; } }); });
    if (!lesson) {
      app.innerHTML = '<h1>Oops!</h1><p>We couldn\'t find that lesson.</p><a class="pill" href="/">See this week\'s challenges</a>';
      return;
    }
    document.title = lesson.title + " – Challenge Time!";
    app.innerHTML =
      '<p class="sub">' + esc(week.title) + " · " + esc(lesson.subject) + (lesson.day ? " · " + esc(lesson.day) : "") + "</p>" +
      "<h1>" + esc(lesson.emoji || "⭐") + " " + esc(lesson.title) + "</h1>" +
      (lesson.objective ? '<p class="objective"><b>We are learning to:</b> ' + esc(lesson.objective) + "</p>" : "") +
      '<h2>Choose your challenge</h2><div class="levels">' + LEVELS.map(function (lv) {
        return '<button type="button" class="level ' + lv.key + '" data-level="' + lv.key + '" aria-pressed="false">' + lv.label + "<small></small></button>";
      }).join("") + '</div><div id="challenge" aria-live="polite"></div>' +
      '<div class="nav"><a class="pill" href="' + esc(subjectPath(week, lesson.subject)) + '">← All ' + esc(lesson.subject) +
      ' lessons</a><a class="pill" href="/w/' + esc(week.id) + '">All subjects</a></div>';

    function ticks() {
      app.querySelectorAll(".level").forEach(function (b) {
        b.querySelector("small").textContent = isDone(lesson.id, b.getAttribute("data-level")) ? "✅ Done" : "";
      });
    }
    function open(lv) {
      app.querySelectorAll(".level").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-level") === lv.key)); });
      var box = document.getElementById("challenge"), done = isDone(lesson.id, lv.key);
      box.innerHTML = '<section class="challenge ' + lv.key + (done ? " done" : "") + '"><span class="tag">' + lv.label + "</span>" +
        body(lesson.challenges[lv.key]) + '<button class="done-btn" type="button">' + (done ? "✅ Done!" : "I did it!") +
        '</button><p class="saved" role="status"></p></section>';
      box.querySelector(".done-btn").onclick = function () {
        var on = !isDone(lesson.id, lv.key), saving = setDone(lesson.id, lv.key, on);
        open(lv);
        ticks();
        var note = box.querySelector(".saved");
        note.textContent = "Saving…";
        saving.then(function (ok) {
          note.textContent = !ok ? "Saved on this device. We'll send it to your teacher when the internet is back."
            : on ? "Well done, " + pupil + "! Your teacher can see you did it." : "OK, we've taken that one off.";
        });
      };
    }
    app.querySelectorAll(".level").forEach(function (b) {
      b.onclick = function () { open(LEVELS.filter(function (lv) { return lv.key === b.getAttribute("data-level"); })[0]); };
    });
    ticks();
  }

  // ---- Teacher results: who has finished what. Needs the teacher code.
  function renderResults(data) {
    document.title = "Results – Challenge Time!";
    var weeks = data.weeks.slice().sort(function (a, b) { return a.start < b.start ? 1 : -1; });
    app.className = "wide";
    app.innerHTML = '<h1>Who has done what?</h1><form class="results-form"><label>Teacher code <input type="password" id="code" autocomplete="current-password"></label>' +
      '<label>Week <select id="week">' + weeks.map(function (w) {
        return '<option value="' + esc(w.id) + '"' + (w === currentWeek(weeks) ? " selected" : "") + ">" + esc(w.title) + "</option>";
      }).join("") + '</select></label><button>Show results</button></form><p class="error" role="alert"></p><div id="table"></div>' +
      '<div class="nav"><a class="pill" href="/teacher">QR codes</a></div>';
    var code = document.getElementById("code"), out = document.getElementById("table"), error = app.querySelector(".error");
    try { code.value = sessionStorage.getItem("code") || ""; } catch (e) {}

    function call(method, extra) {
      return fetch("/api/results?week=" + encodeURIComponent(document.getElementById("week").value) + (extra || ""),
        { method: method, headers: { "x-teacher-code": encodeURIComponent(code.value.trim()) } }).then(function (r) {
        if (r.ok) return r.json();
        throw new Error(r.status === 401 ? "That code isn't right." : r.status === 429 ? "Too many tries. Wait a minute, then try again."
          : r.status === 503 ? "The teacher code hasn't been set up in Netlify yet." : "Couldn't load the results. Try again.");
      });
    }
    function load() {
      error.textContent = "";
      return call("GET").then(function (res) {
        try { sessionStorage.setItem("code", code.value.trim()); } catch (e) {}
        show(weeks.filter(function (w) { return w.id === document.getElementById("week").value; })[0], res.done);
      }).catch(function (e) { out.innerHTML = ""; error.textContent = e.message; });
    }
    function show(week, done) {
      var has = {}, names = [];
      done.forEach(function (d) {
        if (names.indexOf(d.name) < 0) names.push(d.name);
        has[d.name + "|" + d.lesson + "|" + d.level] = true;
      });
      names.sort(function (a, b) { return a.localeCompare(b); });
      if (!names.length) { out.innerHTML = '<p class="empty">Nobody has finished a challenge this week yet.</p>'; return; }
      var total = function (n) { return done.filter(function (d) { return d.name === n; }).length; };
      out.innerHTML = '<p class="sub"><b class="dot mild">M</b> Mild <b class="dot spicy">S</b> Spicy <b class="dot hot">H</b> Hot</p>' +
        '<div class="scroll"><table><thead><tr><th>Pupil</th><th>Total</th>' + week.lessons.map(function (l) {
          return "<th>" + esc(l.emoji) + " " + esc(l.subject) + "<small>" + esc(l.day) + ": " + esc(l.title) + "</small></th>";
        }).join("") + "<th></th></tr></thead><tbody>" + names.map(function (n) {
          return "<tr><th>" + esc(showName(n)) + "</th><td>" + total(n) + "</td>" + week.lessons.map(function (l) {
            return "<td>" + LEVELS.map(function (lv) {
              return has[n + "|" + l.id + "|" + lv.key] ? '<b class="dot ' + lv.key + '" title="' + lv.key + '">' + lv.key[0].toUpperCase() + "</b>" : "";
            }).join("") + "</td>";
          }).join("") + '<td><button type="button" data-name="' + esc(n) + '">Remove</button></td></tr>';
        }).join("") + '</tbody></table></div><button type="button" id="csv">Download spreadsheet (CSV)</button>';
      out.querySelectorAll("[data-name]").forEach(function (b) {
        b.onclick = function () {
          // First tap asks, second tap removes.
          if (!b.classList.contains("sure")) { b.classList.add("sure"); b.textContent = "Tap again to remove"; return; }
          call("DELETE", "&name=" + encodeURIComponent(b.getAttribute("data-name"))).then(load, function (e) { error.textContent = e.message; });
        };
      });
      document.getElementById("csv").onclick = function () {
        var rows = [["Pupil", "Total"].concat(week.lessons.map(function (l) { return l.subject + " " + l.day + ": " + l.title; }))]
          .concat(names.map(function (n) {
            return [showName(n), total(n)].concat(week.lessons.map(function (l) {
              return LEVELS.filter(function (lv) { return has[n + "|" + l.id + "|" + lv.key]; }).map(function (lv) { return showName(lv.key); }).join(", ");
            }));
          }));
        var csv = "\ufeff" + rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(","); }).join("\r\n");
        var a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
        a.download = "challenges-" + week.id + ".csv";
        a.click();
      };
    }
    app.querySelector("form").onsubmit = function (e) { e.preventDefault(); load(); };
    if (code.value) load();
  }

  function qr(url) {
    var q = qrcode(0, "M"); q.addData(url); q.make();
    return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  }
  function teacherRow(title, path) {
    var url = link(path);
    return '<div class="t-row"><div class="qr">' + qr(url) + '</div><div><b>' + esc(title) + '</b><br><code>' + esc(url) +
      '</code><br><button data-copy="' + esc(url) + '">Copy link</button><button data-png="' + esc(url) + '" data-name="' +
      esc(path.replace(/\//g, "_").replace(/^_/, "")) + '">Download QR</button><a href="' + esc(path) + '">Open</a></div></div>';
  }
  function renderTeacher(data) {
    document.title = "Teacher QR codes – Challenge Time!";
    var weeks = data.weeks.slice().sort(function (a, b) { return a.start < b.start ? 1 : -1; });
    app.innerHTML = "<h1>Teacher QR codes</h1>" +
      '<p class="sub">One QR for the whole week, or one per lesson. Links never change, so old slides keep working.</p>' +
      '<div class="nav"><a class="pill" href="/results">📋 See who has done what</a></div>' +
      teacherRow("Always this week (home page)", "/") +
      weeks.map(function (w) {
        return '<div class="t-week"><h2>' + esc(w.title) + "</h2>" + teacherRow("Whole week", "/w/" + w.id) +
          w.lessons.map(function (l) { return teacherRow((l.day ? l.day + " · " : "") + l.subject + ": " + l.title, "/l/" + l.id); }).join("") + "</div>";
      }).join("");
    app.addEventListener("click", function (e) {
      var c = e.target.getAttribute("data-copy"), p = e.target.getAttribute("data-png");
      if (c && navigator.clipboard) navigator.clipboard.writeText(c).then(function () { e.target.textContent = "Copied!"; });
      if (p) downloadPng(p, e.target.getAttribute("data-name") || "qr");
    });
  }
  function downloadPng(url, name) {
    var q = qrcode(0, "M"); q.addData(url); q.make();
    var n = q.getModuleCount(), cell = 20, m = 4, size = (n + m * 2) * cell;
    var cv = document.createElement("canvas"); cv.width = cv.height = size;
    var ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, size, size); ctx.fillStyle = "#000";
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect((c + m) * cell, (r + m) * cell, cell, cell);
    var a = document.createElement("a"); a.download = "qr-" + (name || "home") + ".png"; a.href = cv.toDataURL("image/png"); a.click();
  }

  function route(data) {
    var path = location.pathname.replace(/\/+$/, "");
    var params = new URLSearchParams(location.search);
    var m;
    if ((m = path.match(/^\/l\/(.+)$/)) || params.get("lesson")) {
      var lessonId = m ? decodeURIComponent(m[1]) : params.get("lesson");
      return withPupil(function () { renderLesson(data, lessonId); });
    }
    if ((m = path.match(/^\/w\/([^/]+)(?:\/([^/]+))?$/)) || params.get("week")) {
      var id = m ? decodeURIComponent(m[1]) : params.get("week");
      var week = data.weeks.filter(function (w) { return w.id === id; })[0] || currentWeek(data.weeks);
      var lessons = week.lessons.filter(function (l) { return m && slug(l.subject) === m[2]; });
      return withPupil(function () { lessons.length ? renderSubject(week, lessons) : renderWeek(data, week); });
    }
    if (path === "/results") return renderResults(data);
    if (path === "/teacher" || params.has("teacher")) return renderTeacher(data);
    withPupil(function () { renderWeek(data, currentWeek(data.weeks)); });
  }

  fetch("/data/weeks.json", { cache: "no-cache" })
    .then(function (r) { return r.json(); })
    .then(route)
    .catch(function () { app.innerHTML = '<p class="empty">Couldn\'t load the challenges. Ask your teacher!</p>'; });
})();
