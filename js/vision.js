(function () {
  var mapEl = document.getElementById("vision-journey-map");
  var world = window.ARMADILLO_MAP; // js/vision-map.js
  if (!mapEl || typeof L === "undefined" || !world) return;

  // Raisz armadillo projection (Erwin Raisz, 1943): the world on a curved shell, seen from 20 degrees above.
  // Leaflet shows it as a flat drawing: x to the right and y up, in units of 1/100 globe radius.
  var UNIT = 100;
  var TILT = 20 * Math.PI / 180;
  // The projection squeezes what lies far from its middle, so the middle is halfway between China and the U.S.
  var CENTRE = 180;
  function project(lat, lng) {
    var a = ((lng - CENTRE + 540) % 360 - 180) * Math.PI / 360;
    var b = lat * Math.PI / 180;
    var x = (1 + Math.cos(b)) * Math.sin(a);
    var y = (1 + Math.sin(TILT) - Math.cos(TILT)) / 2 + Math.sin(b) * Math.cos(TILT)
      - (1 + Math.cos(b)) * Math.sin(TILT) * Math.cos(a);
    return L.latLng(y * UNIT, x * UNIT);
  }

  // The drawing stores each line as steps from point to point
  function decode(line) {
    var x = 0;
    var y = 0;
    var points = [];
    for (var i = 0; i < line.length; i += 2) {
      x += line[i];
      y += line[i + 1];
      points.push([y / 10000 * UNIT, x / 10000 * UNIT]);
    }
    return points;
  }

  var outline = decode(world.edge);
  var worldBounds = L.latLngBounds(outline);

  var map = L.map("vision-journey-map", {
    attributionControl: false,
    // A fixed picture: no zooming or moving, so the page scrolls on over it
    zoomControl: false,
    scrollWheelZoom: false,
    doubleClickZoom: false,
    touchZoom: false,
    boxZoom: false,
    keyboard: false,
    dragging: false,
    tap: false,
    crs: L.CRS.Simple,
    minZoom: -2,
    zoomAnimation: false,
    zoomSnap: 0
  });

  // From the bottom: the land, its relief, then the lines
  map.createPane("visionLand");
  map.getPane("visionLand").style.zIndex = "380";
  map.createPane("visionRelief");
  map.getPane("visionRelief").style.zIndex = "390";
  var ground = L.canvas({ padding: 0.3, pane: "visionLand" });
  var paper = L.canvas({ padding: 0.3 });
  function draw(shape, options) {
    return shape(options.points, Object.assign({ renderer: paper, interactive: false, smoothFactor: 0.3 }, options)).addTo(map);
  }
  // The same look as the globe on the Resume page: pale greys on the page itself, with the places of the story
  // (China, Taiwan and the U.S.) a little darker
  var GREY = "#878787";
  var ACCENT = "#666666";
  var land = world.land.map(function (rings) { return rings.map(decode); });
  draw(L.polyline, { renderer: ground, pane: "visionLand", points: world.graticule.map(decode), color: GREY, weight: 1, opacity: 0.18 });
  draw(L.polygon, { renderer: ground, pane: "visionLand", points: land, stroke: false, fillColor: "#eef0f1", fillOpacity: 1 });
  draw(L.polygon, {
    renderer: ground,
    pane: "visionLand",
    points: world.home.map(function (rings) { return rings.map(decode); }),
    stroke: false, fillColor: "#dadada", fillOpacity: 1
  });
  // Shaded relief by Natural Earth (public domain), in the same projection and cut along the coast
  L.imageOverlay("assets/vision_relief.webp", worldBounds, { pane: "visionRelief", opacity: 0.45, interactive: false }).addTo(map);
  draw(L.polygon, { points: land, fill: false, color: GREY, weight: 0.8, opacity: 0.32 });
  draw(L.polygon, { points: outline, fill: false, color: GREY, weight: 1, opacity: 0.35 });

  map.createPane("visionTooltipTop");
  map.getPane("visionTooltipTop").style.zIndex = "760";
  map.createPane("visionPopupTop");
  map.getPane("visionPopupTop").style.zIndex = "900";

  var places = [
    {
      name: "Zibo",
      side: "right",
      lat: 36.8131,
      lng: 118.0548,
      popup: {
        title: "Zibo",
        lines: ["1992-2008", "Hometown"]
      }
    },
    {
      name: "Jinan",
      side: "left",
      lat: 36.6512,
      lng: 117.1201,
      popup: {
        title: "Jinan",
        lines: ["2008-2011", "Shandong Experimental High School"]
      }
    },
    {
      name: "Zhuhai",
      side: "bottom",
      lat: 22.2710,
      lng: 113.5767,
      popup: {
        title: "Zhuhai",
        lines: ["2011-2013", "Sun Yat-sen University<br>(Zhuhai Campus)"]
      }
    },
    {
      name: "Taipei",
      side: "right",
      lat: 25.0330,
      lng: 121.5654,
      popup: {
        title: "Taipei",
        lines: ["2013", "Chinese Culture University<br>(Exchange)"]
      }
    },
    {
      name: "Guangzhou",
      side: "left",
      lat: 23.1291,
      lng: 113.2644,
      popup: {
        title: "Guangzhou",
        lines: ["2013-2015", "Sun Yat-sen University<br>(Guangzhou South Campus)"]
      }
    },
    {
      name: "Athens",
      side: "right",
      lat: 33.9519,
      lng: -83.3576,
      popup: {
        title: "Athens",
        lines: ["2015-2017 (occasionally afterwards)", "University of Georgia"]
      }
    },
    {
      name: "Madison",
      side: "top",
      lat: 43.0731,
      lng: -89.4012,
      popup: {
        title: "Madison",
        lines: ["2017-2026 (occasionally absent)", "University of Wisconsin-Madison"]
      }
    },
    {
      name: "Cupertino / Santa Clara", // 8 km apart, so one dot, at Santa Clara
      side: "left",
      lat: 37.3541,
      lng: -121.9552,
      popup: {
        title: "Cupertino",
        lines: ["2025", "Apple Inc. (Internship)<br>", "<strong>Santa Clara</strong>", "2026-present"]
      }
    }
  ];
  var topLabelCities = {
    Madison: true,
    Zibo: true,
    Guangzhou: true
  };
  var labelCandidates = [
    { direction: "top", dx: 0, dy: -6 },
    { direction: "right", dx: 8, dy: 0 },
    { direction: "left", dx: -8, dy: 0 },
    { direction: "bottom", dx: 0, dy: 8 },
    { direction: "top", dx: 12, dy: -8 },
    { direction: "top", dx: -12, dy: -8 }
  ];
  var pointRecords = [];

  function hoverContent(place) {
    var title = (place.popup && place.popup.title) || place.name;
    var lines = (place.popup && Array.isArray(place.popup.lines)) ? place.popup.lines : [];
    var safeLines = lines.filter(Boolean);
    var body = safeLines.length ? "<br>" + safeLines.join("<br>") : "";
    return "<strong>" + title + "</strong>" + body;
  }

  var group = L.featureGroup();
  places.forEach(function (p) {
    var marker = L.circleMarker(project(p.lat, p.lng), {
      radius: 3.2,
      color: "#ffffff", // a white rim keeps neighbours apart
      weight: 1.2,
      fillColor: ACCENT,
      fillOpacity: 1,
      interactive: false
    }).addTo(group);
    marker.bindPopup(hoverContent(p), {
      closeButton: false,
      autoClose: false,
      closeOnClick: false,
      autoPan: false,
      pane: "visionPopupTop"
    });
    pointRecords.push({
      place: p,
      marker: marker,
      priority: topLabelCities[p.name] ? 1 : 0
    });
  });

  // The moves, from each place to the next, with an arrow halfway on the long ones
  places.slice(1).forEach(function (to, n) {
    var a = project(places[n].lat, places[n].lng);
    var b = project(to.lat, to.lng);
    var dx = b.lng - a.lng;
    var dy = b.lat - a.lat;
    var length = Math.hypot(dx, dy);
    // Bend every line upwards, like the arcs on the globe
    var bend = 0.32 * (dx < 0 ? -1 : 1);
    var middle = { x: (a.lng + b.lng) / 2 - dy * bend, y: (a.lat + b.lat) / 2 + dx * bend };
    var along = function (s) {
      var p = (1 - s) * (1 - s);
      var q = 2 * s * (1 - s);
      return [p * a.lat + q * middle.y + s * s * b.lat, p * a.lng + q * middle.x + s * s * b.lng];
    };
    var points = [];
    for (var i = 0; i <= 48; i += 1) points.push(along(i / 48));
    draw(L.polyline, { points: points, color: ACCENT, weight: 1.4, opacity: 0.6, smoothFactor: 0 });
    if (length < 15) return;
    var at = along(0.5);
    var heading = Math.atan2(dy, dx); // halfway, the curve runs parallel to the straight line
    draw(L.polygon, {
      points: [0, 2.5, -2.5].map(function (turn) {
        return [at[0] + 1.7 * Math.sin(heading + turn), at[1] + 1.7 * Math.cos(heading + turn)];
      }),
      stroke: false, fillColor: ACCENT, fillOpacity: 0.85, smoothFactor: 0
    });
  });

  group.addTo(map);

  // The whole world, as wide as the text
  function applyViewport() {
    map.fitBounds(worldBounds, { animate: false, padding: [1, 1] });
  }

  function syncMapSize() {
    map.invalidateSize({ pan: false, animate: false });
    applyViewport();
  }

  applyViewport();

  // On a phone the names are smaller (see css/style.css)
  function small() {
    return map.getSize().x < 600;
  }

  function overlapArea(a, b) {
    var w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
    var h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    return w * h;
  }

  function labelBox(point, name, candidate) {
    var width = small() ? name.length * 4.8 + 6 : Math.max(44, name.length * 7.1 + 18);
    var height = small() ? 14 : 22;
    var left = point.x;
    var top = point.y;

    if (candidate.direction === "top") {
      left = point.x - width / 2 + candidate.dx;
      top = point.y - height + candidate.dy;
    } else if (candidate.direction === "bottom") {
      left = point.x - width / 2 + candidate.dx;
      top = point.y + candidate.dy;
    } else if (candidate.direction === "left") {
      left = point.x - width + candidate.dx;
      top = point.y - height / 2 + candidate.dy;
    } else {
      left = point.x + candidate.dx;
      top = point.y - height / 2 + candidate.dy;
    }

    return {
      left: left - 2,
      top: top - 2,
      right: left + width + 2,
      bottom: top + height + 2
    };
  }

  function overflowPenalty(box, size) {
    var px = 0;
    if (box.left < 0) px += -box.left;
    if (box.right > size.x) px += box.right - size.x;
    if (box.top < 0) px += -box.top;
    if (box.bottom > size.y) px += box.bottom - size.y;
    return px * 10;
  }

  function bindLabel(record, candidate, hidden) {
    if (record.marker.getTooltip()) {
      record.marker.unbindTooltip();
    }
    if (hidden) return;
    record.marker.bindTooltip(record.place.name, {
      permanent: true,
      direction: candidate.direction,
      offset: [candidate.dx, candidate.dy],
      opacity: 0.95,
      className: "map-label",
      interactive: false,
      pane: record.priority ? "visionTooltipTop" : "tooltipPane"
    });
    record.marker.openTooltip();
  }

  function layoutLabels() {
    mapEl.classList.toggle("map-small", small());
    var size = map.getSize();
    var placed = [];
    // Names should not cover any dot
    var dots = pointRecords.map(function (record) {
      var at = map.latLngToContainerPoint(record.marker.getLatLng());
      return { left: at.x - 7, top: at.y - 7, right: at.x + 7, bottom: at.y + 7 };
    });
    var sorted = pointRecords.slice().sort(function (a, b) {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return a.place.name.localeCompare(b.place.name);
    });

    sorted.forEach(function (record) {
      var point = map.latLngToContainerPoint(record.marker.getLatLng());
      var best = labelCandidates[0];
      var bestScore = Number.POSITIVE_INFINITY;
      var bestOverlap = Number.POSITIVE_INFINITY;

      labelCandidates.forEach(function (candidate) {
        var box = labelBox(point, record.place.name, candidate);
        var overlap = 0;
        for (var i = 0; i < placed.length; i += 1) {
          overlap += overlapArea(box, placed[i]);
        }
        var score = overlap + overflowPenalty(box, size);
        dots.forEach(function (dot) {
          score += overlapArea(box, dot) * 6;
        });
        if (candidate.direction !== record.place.side) score += 60; // the side away from the lines
        if (score < bestScore) {
          bestScore = score;
          bestOverlap = overlap;
          best = candidate;
        }
      });

      var hide = !record.priority && bestOverlap > 280;
      bindLabel(record, best, hide);
      record.box = hide ? null : labelBox(point, record.place.name, best);
      if (!hide) {
        placed.push(record.box);
      }
    });
  }

  layoutLabels();
  map.on("zoomend moveend", layoutLabels);

  // Easy to hit: a name counts as well as its dot, and so does the space around the dot. The nearest place wins.
  var active = null;
  function pick(point, reach) {
    var labelled = pointRecords.filter(function (record) {
      var box = record.box;
      return box && point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom;
    });
    var nearest = null;
    var shortest = reach;
    (labelled.length ? labelled : pointRecords).forEach(function (record) {
      var distance = point.distanceTo(map.latLngToContainerPoint(record.marker.getLatLng()));
      if (distance < shortest || (labelled.length && !nearest)) {
        shortest = distance;
        nearest = record;
      }
    });
    return nearest;
  }
  function activate(record) {
    if (record === active) return;
    if (active) {
      active.marker.closePopup();
      active.marker.setStyle({ radius: 3.2 });
    }
    active = record;
    if (active) {
      active.marker.setStyle({ radius: 5.5 });
      active.marker.bringToFront();
      active.marker.openPopup();
      // Near the edge of a low and narrow map on a phone, move the box inwards but leave its tip at the dot
      var box = active.marker.getPopup().getElement();
      var tip = box.querySelector(".leaflet-popup-tip-container");
      box.style.marginLeft = tip.style.marginLeft = "";
      var at = box.getBoundingClientRect();
      var frame = mapEl.getBoundingClientRect();
      var inwards = Math.max(frame.left + 4 - at.left, Math.min(0, frame.right - 4 - at.right));
      if (inwards) {
        box.style.marginLeft = inwards + "px";
        tip.style.marginLeft = -20 - inwards + "px";
      }
    }
    map.getContainer().style.cursor = active ? "pointer" : "";
  }
  map.getPane("visionPopupTop").style.pointerEvents = "none"; // an open box never hides the places below it
  // Straight from the page, because Leaflet's own mouse events skip some movements over its canvas
  function pointed(event, reach) {
    return pick(map.mouseEventToContainerPoint(event), reach);
  }
  mapEl.addEventListener("pointermove", function (event) {
    if (event.pointerType === "mouse") activate(pointed(event, 26));
  });
  mapEl.addEventListener("pointerleave", function (event) {
    if (event.pointerType === "mouse") activate(null);
  });
  mapEl.addEventListener("click", function (event) {
    activate(pointed(event, 34)); // a tap on a touch screen
  });
  // The motto of the page follows the equator across the Pacific
  var motto = document.getElementById("about-lead");
  function drawMotto() {
    var old = mapEl.querySelector(".map-motto");
    if (old) old.remove();
    var width = mapEl.clientWidth;
    var middle = 187; // degrees east: clear of the land on both sides
    var path = "";
    var length = 0;
    var start = 0;
    var last = null;
    // Exact positions: Leaflet's own function rounds to whole pixels, which would shake the letters
    var corner = map.containerPointToLayerPoint([0, 0]).add(map.getPixelOrigin());
    for (var lng = 60; lng <= 310; lng++) {
      var point = map.project(project(0, lng)).subtract(corner);
      if (last) length += Math.hypot(point.x - last.x, point.y - last.y);
      if (lng === middle) start = length;
      path += (last ? "L" : "M") + point.x.toFixed(3) + " " + point.y.toFixed(3);
      last = point;
    }
    var size = Math.max(10.5, Math.min(20, width * 0.0192));
    var words = ' dy="0.33em" font-size="' + size.toFixed(1) + '"><textPath href="#equator" startOffset="' + start.toFixed(1) + '">'
      + motto.textContent.trim() + "</textPath></text>";
    mapEl.insertAdjacentHTML("beforeend", '<svg class="map-motto" aria-hidden="true"><path id="equator" fill="none" d="' + path
      + '"/><text class="map-motto-halo"' + words + "<text" + words + "</svg>");
  }
  if (motto) {
    map.on("resize zoomend moveend", drawMotto);
    drawMotto();
  }

  window.addEventListener("load", function () {
    setTimeout(syncMapSize, 120);
    setTimeout(syncMapSize, 320);
  });

  window.addEventListener("resize", syncMapSize);
  window.addEventListener("orientationchange", function () {
    setTimeout(syncMapSize, 180);
  });
})();
