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
  // A challenge is either a string or a list of strings (shown as bullet steps).
  function body(c) {
    if (Array.isArray(c)) return "<ul>" + c.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
    return "<p>" + esc(c) + "</p>";
  }
  function link(path) { return location.origin + path; }

  function currentWeek(weeks) {
    var today = new Date().toISOString().slice(0, 10);
    var sorted = weeks.slice().sort(function (a, b) { return a.start < b.start ? -1 : 1; });
    var pick = sorted[0];
    sorted.forEach(function (w) { if (w.start <= today) pick = w; });
    return pick;
  }

  function lessonCard(l) {
    return '<li><a class="lesson-link" href="/l/' + esc(l.id) + '"><span class="emoji">' + esc(l.emoji || "⭐") +
      '</span><span><b>' + esc(l.subject) + ": " + esc(l.title) + "</b><small>" + esc(l.day || "") + "</small></span></a></li>";
  }

  // Cooking rota: data.cooking maps day name -> cook ("" = not decided yet).
  var DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  function todayName() { return DAYS[(new Date().getDay() + 6) % 7]; }
  function cookingRota(data, full) {
    var rota = data.cooking;
    if (!rota) return "";
    var today = todayName();
    var cook = function (d) { return rota[d] ? esc(rota[d]) : '<span class="tbc">Not decided</span>'; };
    var html = '<section class="cooking"><h2>🍳 Who\'s cooking?</h2>' +
      '<p class="cook-today">Today (' + today + "): <b>" + cook(today) + "</b></p>";
    if (full) {
      html += '<ul class="cook-list">' + DAYS.map(function (d) {
        return '<li' + (d === today ? ' class="today"' : "") + "><span>" + d + "</span><b>" + cook(d) + "</b></li>";
      }).join("") + "</ul>";
    } else {
      html += '<a class="pill" href="/cooking">See the whole week</a>';
    }
    return html + "</section>";
  }
  function renderCooking(data) {
    document.title = "Who's cooking? – Challenge Time!";
    app.innerHTML = cookingRota(data, true) || '<p class="empty">No cooking rota yet.</p>';
    app.innerHTML += '<div class="nav"><a class="pill" href="/">← This week\'s challenges</a></div>';
  }

  function renderWeek(data, week) {
    if (!week) { app.innerHTML = '<p class="empty">No challenges yet. Check back soon!</p>'; return; }
    document.title = week.title + " – Challenge Time!";
    var others = data.weeks.filter(function (w) { return w !== week; })
      .sort(function (a, b) { return a.start < b.start ? 1 : -1; }).slice(0, 6);
    app.innerHTML =
      "<h1>" + esc(week.title) + "</h1>" +
      '<p class="sub">Pick your lesson, then choose your challenge!</p>' +
      '<ul class="lesson-list">' + week.lessons.map(lessonCard).join("") + "</ul>" +
      cookingRota(data, false) +
      (others.length ? "<h2>Other weeks</h2><div class=\"nav\">" + others.map(function (w) {
        return '<a class="pill" href="/w/' + esc(w.id) + '">' + esc(w.title) + "</a>";
      }).join("") + "</div>" : "");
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
      '<p class="sub">' + esc(week.title) + (lesson.day ? " · " + esc(lesson.day) : "") + "</p>" +
      "<h1>" + esc(lesson.emoji || "⭐") + " " + esc(lesson.subject) + ": " + esc(lesson.title) + "</h1>" +
      (lesson.objective ? '<p class="objective"><b>We are learning to:</b> ' + esc(lesson.objective) + "</p>" : "") +
      LEVELS.map(function (lv) {
        var c = lesson.challenges && lesson.challenges[lv.key];
        if (!c) return "";
        var key = "done:" + lesson.id + ":" + lv.key;
        var done = localStorage.getItem(key) === "1";
        return '<section class="challenge ' + lv.key + (done ? " done" : "") + '" data-key="' + key + '">' +
          '<span class="tag">' + lv.label + "</span>" + body(c) +
          '<button class="done-btn" type="button">' + (done ? "✅ Done!" : "I did it!") + "</button></section>";
      }).join("") +
      '<div class="nav"><a class="pill" href="/w/' + esc(week.id) + '">← All ' + esc(week.title) + " lessons</a></div>";
    app.querySelectorAll(".done-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        var s = b.parentNode, k = s.getAttribute("data-key"), on = !s.classList.contains("done");
        try { on ? localStorage.setItem(k, "1") : localStorage.removeItem(k); } catch (e) {}
        s.classList.toggle("done", on);
        b.textContent = on ? "✅ Done!" : "I did it!";
      });
    });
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
    if ((m = path.match(/^\/l\/(.+)$/)) || params.get("lesson")) return renderLesson(data, m ? decodeURIComponent(m[1]) : params.get("lesson"));
    if ((m = path.match(/^\/w\/(.+)$/)) || params.get("week")) {
      var id = m ? decodeURIComponent(m[1]) : params.get("week");
      return renderWeek(data, data.weeks.filter(function (w) { return w.id === id; })[0] || currentWeek(data.weeks));
    }
    if (path === "/cooking" || params.has("cooking")) return renderCooking(data);
    if (path === "/teacher" || params.has("teacher")) return renderTeacher(data);
    renderWeek(data, currentWeek(data.weeks));
  }

  fetch("/data/weeks.json", { cache: "no-cache" })
    .then(function (r) { return r.json(); })
    .then(route)
    .catch(function () { app.innerHTML = '<p class="empty">Couldn\'t load the challenges. Ask your teacher!</p>'; });
})();
