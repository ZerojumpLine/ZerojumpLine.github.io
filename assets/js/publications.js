// Show the current calendar year and four preceding years, including on filtered lists.
(function () {
  var firstYear = new Date().getFullYear() - 4;

  function archive(label) {
    var details = document.createElement("details");
    details.className = "zl-pub-archive";
    var summary = document.createElement("summary");
    summary.textContent = label;
    details.appendChild(summary);
    return details;
  }

  function orderCategories() {
    var box = document.querySelector("#quarto-margin-sidebar .quarto-listing-category");
    if (!box) return;
    var items = Array.prototype.slice.call(box.querySelectorAll(".category"));
    function rank(el) {
      var name = el.textContent.replace(/\(\d+\)/, "").trim().toLowerCase();
      if (name === "all") return [0, 0];
      if (name === "highlights") return [1, 0];
      if (name === "first or corresponding author") return [2, 0];
      if (/^\d{4}$/.test(name)) return [3, -parseInt(name, 10)];
      return [4, name];
    }
    items.sort(function (a, b) {
      var ra = rank(a), rb = rank(b);
      if (ra[0] !== rb[0]) return ra[0] - rb[0];
      return ra[1] < rb[1] ? -1 : ra[1] > rb[1] ? 1 : 0;
    });
    var earlier = archive("Earlier years");
    items.forEach(function (el) {
      var key = rank(el);
      if (key[0] === 3 && -key[1] < firstYear) earlier.appendChild(el);
      else box.appendChild(el);
    });
    if (earlier.querySelector(".category")) box.appendChild(earlier);

    // Quarto hides the category sidebar on phones. Reuse its filters and counts.
    var select = document.createElement("select");
    select.className = "form-select zl-pub-filter d-md-none mb-4";
    select.setAttribute("aria-label", "Filter publications");
    var olderOptions = document.createElement("optgroup");
    olderOptions.label = "Earlier years";
    items.forEach(function (el) {
      var label = el.textContent.trim().replace(/^highlights/, "Highlights")
        .replace("First or corresponding author", "First or corresponding");
      var group = earlier.contains(el) ? olderOptions : select;
      group.appendChild(new Option(label, el.dataset.category));
    });
    if (olderOptions.children.length) select.appendChild(olderOptions);
    select.addEventListener("change", function () {
      window.quartoListingCategory(select.value);
    });
    function syncSelection() {
      var active = box.querySelector(".category.active");
      select.value = active ? active.dataset.category : "";
      if (earlier.contains(active)) earlier.open = true;
    }
    syncSelection();
    new MutationObserver(syncSelection).observe(box, { subtree: true, attributeFilter: ["class"] });
    document.getElementById("listing-papers").before(select);
  }

  function markYears(list) {
    list.list.querySelectorAll(".listing-category").forEach(function (tag) {
      var name = tag.textContent.trim();
      if (/^\d{4}$/.test(name)) tag.classList.add("zl-year-tag");
    });
    var last = null;
    var older = [];
    list.visibleItems.forEach(function (item) {
      var post = item.elm;
      var date = post.querySelector(".listing-date");
      var m = date && date.textContent.match(/\d{4}/);
      var year = m ? m[0] : null;
      var start = year && year !== last;
      post.classList.toggle("zl-year-start", !!start);
      if (start) post.setAttribute("data-year", year);
      else post.removeAttribute("data-year");
      if (year && Number(year) < firstYear) older.push(post);
      last = year || last;
    });

    // Selecting an archived year explicitly should reveal its papers immediately.
    var active = document.querySelector("#quarto-margin-sidebar .category.active");
    if (!older.length || (active && active.closest(".zl-pub-archive"))) return;
    var details = archive("Papers before " + firstYear + " (" + older.length + ")");
    list.list.appendChild(details);
    older.forEach(function (post) { details.appendChild(post); });
  }

  function init() {
    var list = window["quarto-listings"] && window["quarto-listings"]["listing-papers"];
    if (!list) return;
    orderCategories();
    // List.js rebuilds the rows on each filter change. Fold after that rebuild
    // and keep complete years together instead of paginating every 25 papers.
    var pagination = document.getElementById("papers-pagination");
    if (pagination) pagination.hidden = true;
    list.on("updated", markYears);
    list.show(1, list.items.length);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
