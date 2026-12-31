(function ($) {
  "use strict";

  var setupLegoSearch = function () {
    var $searchInput = $('#lego-search');
    if (!$searchInput.length) {
      return;
    }

    var $searchWrap = $searchInput.closest('.portfolio-search');
    var $searchClear = $('#lego-search-clear');
    var $filters = $('#lego-filters');
    var $filtersLabel = $('#lego-filters-label');
    var $filterCount = $('#lego-filter-count');
    var $intro = $('#lego-intro');
    var $outro = $('#lego-outro');
    var $items = $('.portfolio-item').filter(function () {
      return $(this).find('.portfolio-link').length > 0;
    });
    var resizeTimer = null;
    var mapTypeFilter = '*';
    var mediumFilter = '*';
    var scaleFilter = '*';


    var syncCardShellWidths = function () {
      $items.each(function () {
        var $item = $(this);
        var $link = $item.find('.portfolio-link').first();
        if ($link.length) {
          $item.css('--portfolio-shell-width', $link.outerWidth() + 'px');
        }
      });
    };

    var matchesSearch = function ($item, query) {
      if (!query) {
        return true;
      }

      var itemText = $item.text();
      var classText = $item.attr('class') || '';
      var tagKeywords = classText
        .split(' ')
        .filter(function (className) {
          return className.indexOf('tag_') === 0;
        })
        .map(function (className) {
          return className.replace('tag_', '').replace(/_/g, ' ');
        })
        .join(' ');

      var combinedText = (itemText + ' ' + tagKeywords).toLowerCase();
      return combinedText.indexOf(query) !== -1;
    };

    var matchesFilter = function ($item) {
      var matchMapType = mapTypeFilter === '*' ? true : $item.is(mapTypeFilter);
      var matchMedium = mediumFilter === '*' ? true : $item.is(mediumFilter);
      var matchScale = scaleFilter === '*' ? true : $item.is(scaleFilter);
      return matchMapType && matchMedium && matchScale;
    };

    var syncFilterState = function () {
      if (!$filters.length) {
        return;
      }
      $filters.find('a[data-filter]').removeClass('active').attr('aria-pressed', 'false');

      var isResetActive = mapTypeFilter === '*' && mediumFilter === '*' && scaleFilter === '*';
      $filters.find('a[data-group="reset"]').toggleClass('active', isResetActive).attr('aria-pressed', isResetActive ? 'true' : 'false');

      if (mapTypeFilter !== '*') {
        $filters.find('a[data-group="map_type"][data-filter="' + mapTypeFilter + '"]').addClass('active').attr('aria-pressed', 'true');
      }
      if (mediumFilter !== '*') {
        $filters.find('a[data-group="medium"][data-filter="' + mediumFilter + '"]').addClass('active').attr('aria-pressed', 'true');
      }
      if (scaleFilter !== '*') {
        $filters.find('a[data-group="scale"][data-filter="' + scaleFilter + '"]').addClass('active').attr('aria-pressed', 'true');
      }
    };

    var applyView = function () {
      var query = $searchInput.val().trim().toLowerCase();
      var hasSearch = query.length > 0;

      $searchWrap.toggleClass('has-value', hasSearch);
      $outro.removeClass('is-hidden');
      $filters.add($filtersLabel).toggleClass('is-hidden', hasSearch);

      $items.each(function () {
        var $item = $(this);
        var visible = matchesSearch($item, query) && matchesFilter($item);
        $item.toggleClass('is-hidden', !visible);
      });

      // Show how many cards are currently visible out of all cards.
      var visibleCount = $items.filter(function () {
        return !$(this).hasClass('is-hidden');
      }).length;
      $filterCount.text('Showing ' + visibleCount + ' of ' + $items.length + ' maps  (oldest to newest)');

      syncCardShellWidths();
    };

    $searchInput.on('input', applyView);

    $searchClear.on('click', function () {
      $searchInput.val('');
      applyView();
      $searchInput.focus();
    });

    $filters.on('click', 'a[data-filter]', function (e) {
      e.preventDefault();
      var $clicked = $(this);
      var group = $clicked.attr('data-group') || '';
      var nextFilter = $clicked.attr('data-filter') || '*';

      if (group === 'reset') {
        mapTypeFilter = '*';
        mediumFilter = '*';
        scaleFilter = '*';
      } else if (group === 'map_type') {
        mapTypeFilter = mapTypeFilter === nextFilter ? '*' : nextFilter;
      } else if (group === 'medium') {
        mediumFilter = mediumFilter === nextFilter ? '*' : nextFilter;
      } else if (group === 'scale') {
        scaleFilter = scaleFilter === nextFilter ? '*' : nextFilter;
      } else {
        mapTypeFilter = mapTypeFilter === nextFilter ? '*' : nextFilter;
      }

      syncFilterState();
      applyView();
    });

    $(window).on('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(syncCardShellWidths, 100);
    });

    syncFilterState();
    applyView();
    syncCardShellWidths();
  };

  $(window).on('load', function () {
    setupLegoSearch();
  });
})(jQuery);

(function () {
  var mapEl = document.getElementById("lego-journey-map");
  if (!mapEl || typeof L === "undefined") return;

  var worldBounds = L.latLngBounds(
    L.latLng(-85.05112878, -180),
    L.latLng(85.05112878, 180)
  );

  var map = L.map("lego-journey-map", {
    attributionControl: false,
    zoomControl: true,
    scrollWheelZoom: true,
    dragging: !L.Browser.mobile, // on a phone one finger scrolls the page, two fingers move and zoom the map
    tap: false,
    maxBounds: worldBounds,
    maxBoundsViscosity: 1.0,
    zoomAnimation: false,
    zoomDelta: 1,
    zoomSnap: 1,
    wheelPxPerZoomLevel: 160
  });
  L.control.attribution({ prefix: false }).addTo(map);

  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 16,
    updateWhenIdle: true,
    noWrap: true,
    attribution: "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ"
  }).addTo(map);

  map.createPane("legoTooltipTop");
  map.getPane("legoTooltipTop").style.zIndex = "760";
  map.createPane("legoPopupTop");
  map.getPane("legoPopupTop").style.zIndex = "900";

  var places = [
    {
      name: "Wisconsin",
      lat: 44.6429,
      lng: -89.7357,
      popup: {
        title: "Wisconsin",
        items: [
          { label: "LEGO Topographic Map of Wisconsin", href: "lego/lego_wisconsin.html" },
          { label: "LEGO Logo of Wisconsin Land Information Association", href: "lego/lego_wlia_logo.html" }
        ]
      }
    },
    {
      name: "Colorado",
      lat: 38.9991,
      lng: -105.5468,
      popup: {
        title: "Colorado",
        items: [
          { label: "LEGO Topographic Map of Colorado", href: "lego/lego_colorado.html" }
        ]
      }
    },
    {
      name: "Georgia",
      lat: 32.6541,
      lng: -83.4527,
      popup: {
        title: "Georgia",
        items: [
          { label: "LEGO Topographic Map of Georgia", href: "lego/lego_georgia.html" },
          { label: "Mini LEGO Map of Georgia", href: "lego/lego_mini_ga.html" }
        ]
      }
    },
    {
      name: "Arizona",
      lat: 34.2919,
      lng: -111.6610,
      popup: {
        title: "Arizona",
        items: [
          { label: "Physical Geography of Arizona in LEGO Style", href: "lego/lego_arizona.html" }
        ]
      }
    },
    {
      name: "New Zealand",
      lat: -41.8111,
      lng: 172.6674,
      popup: {
        title: "New Zealand",
        items: [
          { label: "Physical Geography of New Zealand in LEGO Style", href: "lego/lego_new_zealand.html" }
        ]
      }
    },
    {
      name: "North America",
      lat: 56.4933,
      lng: -92.3145,
      popup: {
        title: "North America",
        items: [
          { label: "LEGO Topographic Map of North America", href: "lego/lego_north_america.html" },
          { label: "LEGO NACIS Transit Map Logo", href: "lego/lego_nacis_logo.html" }
        ]
      }
    },
    {
      name: "Seattle-Tacoma",
      lat: 47.5529,
      lng: -121.8636,
      popup: {
        title: "Seattle-Tacoma Area",
        items: [
          { label: "LEGO Style Map Quilt for NACIS 2024", href: "lego/lego_quilt.html" }
        ]
      }
    },
    {
      name: "Tennessee",
      lat: 35.8468,
      lng: -86.3418,
      popup: {
        title: "Tennessee",
        items: [
          { label: "LEGO Topographic Map of Tennessee", href: "lego/lego_tennessee.html" }
        ]
      }
    },
    {
      name: "United States",
      lat: 45.6795,
      lng: -112.5518,
      popup: {
        title: "United States",
        items: [
          { label: "LEGO Cartogram of U.S. Presidential Election 2024", href: "lego/lego_election_2024.html" },
          { label: "Gridded Cartogram of U.S. Population", href: "lego/us_pop_cartogram.html" },
          { label: "LEGO Mini Topographic USA", href: "lego/lego_mini_usa.html" }
        ]
      }
    },
    {
      name: "Null Island",
      lat: 0,
      lng: 0,
      popup: {
        title: "Null Island",
        items: [
          { label: "LEGO Cube Globe", href: "lego/lego_globe.html" },
          { label: "LEGO Moon Map", href: "lego/lego_moon.html" },
          { label: "LEGO 2026 New Year Map", href: "lego/lego_2026.html" },
          { label: "A Mini Gallery of LEGO Style Topographic Maps", href: "lego/lego_map_gallery.html" },
          { label: "LEGO Heart-Shape World Map in Werner Projection", href: "lego/lego_heart_map.html" },
          { label: "Mini LEGO Map Book", href: "lego/lego_mini_map_book.html" }
        ]
      }
    },
    {
      name: "West Hemisphere",
      lat: 0,
      lng: -90,
      popup: {
        title: "Western Hemisphere",
        items: [
          { label: "LEGO Hemisphere World Map", href: "lego/lego_hemispheres.html" }
        ]
      }
    },
    {
      name: "East Hemisphere",
      lat: 0,
      lng: 90,
      popup: {
        title: "Eastern Hemisphere",
        items: [
          { label: "LEGO Hemisphere World Map", href: "lego/lego_hemispheres.html" }
        ]
      }
    },
    {
      name: "Ukraine",
      lat: 49.1587,
      lng: 31.2529,
      popup: {
        title: "Ukraine",
        items: [
          { label: "LEGO Map of Ukraine in Conflict", href: "lego/lego_ukraine.html" }
        ]
      }
    },
    {
      name: "Madison",
      lat: 43.0731,
      lng: -89.4012,
      popup: {
        title: "Madison",
        items: [
          { label: "3D LEGO Map of Madison City Flag", href: "lego/lego_madison_flag.html" },
          { label: "LEGO Madison BRT Map", href: "lego/lego_madison_brt.html" },
          { label: "LEGO Christmas-Themed Map of Madison", href: "lego/lego_madison_christmas.html" },
          { label: "LEGO Micromapping of Room Layout", href: "lego/lego_room.html" }
        ]
      }
    },
    {
      name: "Ireland",
      lat: 53.4278,
      lng: -7.8836,
      popup: {
        title: "Ireland",
        items: [
          { label: "Mini LEGO Map of Ireland", href: "lego/lego_ireland.html" },
          { label: "LEGO Ireland Map in Theme of St. Patrick's Day", href: "lego/lego_st_patricks.html" }
        ]
      }
    },
    {
      name: "California",
      lat: 37.2421,
      lng: -119.6059,
      popup: {
        title: "California",
        items: [
          { label: "LEGO Topographic Map of California", href: "lego/lego_california.html" },
          { label: "Apple-Themed Topographic Map of California", href: "lego/lego_apple.html" }
        ]
      }
    },
    {
      name: "Cupertino",
      lat: 37.3229,
      lng: -122.0322,
      popup: {
        title: "Cupertino",
        items: [
          { label: "LEGO Apple Maps Icon", href: "lego/lego_apple_maps.html" }
        ]
      }
    },
    {
      name: "Pennsylvania",
      lat: 40.8985,
      lng: -77.8413,
      popup: {
        title: "Pennsylvania",
        items: [
          { label: "LEGO Topographic Map of Pennsylvania", href: "lego/lego_pa.html" }
        ]
      }
    },
    {
      name: "Atlanta",
      lat: 33.7490,
      lng: -84.3880,
      popup: {
        title: "Atlanta",
        items: [
          { label: "LEGO Atlanta Metro (MARTA) Map", href: "lego/lego_marta.html" }
        ]
      }
    },
    {
      name: "Athens",
      lat: 33.9519,
      lng: -83.3576,
      popup: {
        title: "Athens, Georgia",
        items: [
          { label: "LEGO Georgia Map with UGA Logo", href: "lego/lego_uga.html" }
        ]
      }
    },
    {
      name: "Great Lakes",
      lat: 45.3382,
      lng: -84.7721,
      popup: {
        title: "Great Lakes",
        items: [
          { label: "LEGO Bathymetric Map of the Great Lakes", href: "lego/lego_great_lakes.html" }
        ]
      }
    },
    {
      name: "Lawrenceville",
      lat: 33.9562,
      lng: -83.9879,
      popup: {
        title: "Lawrenceville, Georgia",
        items: [
          { label: "LEGO Map of Lawrenceville", href: "lego/lego_lawrenceville.html" }
        ]
      }
    },
    {
      name: "Mountain View",
      lat: 37.4220,
      lng: -122.0841,
      popup: {
        title: "Google HQ",
        items: [
          { label: "LEGO Google Maps Icon", href: "lego/lego_google_maps.html" }
        ]
      }
    },
    {
      name: "British Isles",
      lat: 53.9169,
      lng: -4.0203,
      popup: {
        title: "British Isles",
        items: [
          { label: "LEGO Map of the UK and Ireland", href: "lego/lego_uk_ie.html" },
          { label: "LEGO Topographic Map of the British Isles", href: "lego/lego_british_isles.html" }
        ]
      }
    },
    {
      name: "Kanto",
      lat: 36.1077,
      lng: 139.6903,
      popup: {
        title: "Kanto, Japan",
        items: [
          { label: "Pokémon Kanto Region Map", href: "lego/pokemon.html" }
        ]
      }
    },
    {
      name: "Kyushu",
      lat: 32.6233,
      lng: 130.7741,
      popup: {
        title: "Kyushu, Japan",
        items: [
          { label: "LEGO Pokemon Hoenn Map", href: "lego/lego_pokemon_hoenn.html" }
        ]
      }
    }
  ,
    {
      name: "Missouri",
      lat: 38.3702,
      lng: -92.4841,
      popup: {
        title: "Missouri",
        items: [
          { label: "LEGO Topographic Map of Missouri", href: "lego/lego_missouri.html" }
        ]
      }
    }
  ,
    {
      name: "Contiguous U.S.",
      lat: 39.5259,
      lng: -99.1270,
      popup: {
        title: "Contiguous U.S.",
        items: [
          { label: "LEGO Maps of Contiguous U.S.", href: "lego/lego_conus.html" }
        ]
      }
    }
  ,
    {
      name: "San Francisco Bay Area",
      lat: 37.9924,
      lng: -122.2320,
      popup: {
        title: "San Francisco Bay Area",
        items: [
          { label: "Mapping BayGeo Membership in LEGO Style", href: "lego/lego_baygeo.html" }
        ]
      }
    },
    {
      name: "Texas",
      lat: 31.5003,
      lng: -99.3554,
      popup: {
        title: "Texas",
        items: [
          { label: "LEGO Topographic Map of Texas", href: "lego/lego_texas.html" }
        ]
      }
    },
    {
      name: "Illinois",
      lat: 40.1266,
      lng: -89.1544,
      popup: {
        title: "Illinois",
        items: [
          { label: "LEGO Topographic Map of Illinois", href: "lego/lego_illinois.html" }
        ]
      }
    },
    {
      name: "New York",
      lat: 42.9902,
      lng: -75.6892,
      popup: {
        title: "New York",
        items: [
          { label: "LEGO Topographic Map of New York", href: "lego/lego_new_york.html" }
        ]
      }
    },
    {
      name: "West Virginia",
      lat: 38.6468,
      lng: -80.6114,
      popup: {
        title: "West Virginia",
        items: [
          { label: "LEGO Topographic Map of West Virginia", href: "lego/lego_west_virginia.html" }
        ]
      }
    },
    {
      name: "Xi'an",
      lat: 34.3416,
      lng: 108.9398,
      popup: {
        title: "Xi'an, China",
        items: [
          { label: "LEGO Topographic Map of Xi'an, China", href: "lego/lego_xian.html" }
        ]
      }
    },
    {
      name: "Savannah",
      lat: 32.0809,
      lng: -81.0912,
      popup: {
        title: "Savannah, Georgia",
        items: [
          { label: "LEGO Map of Savannah Historic District", href: "lego/lego_savannah.html" }
        ]
      }
    },
    {
      name: "Antarctica",
      lat: -63.2167,
      lng: -57.2833,
      popup: {
        title: "Antarctica",
        items: [
          { label: "LEGO Topographic-Bathymetric Map of Antarctica", href: "lego/lego_antarctica.html" }
        ]
      }
    }
  ];

  var topLabelCities = {
    Madison: true,
    Georgia: true,
    California: true,
    BritishIsles: false,
    NewZealand: false,
    UnitedStates: true
  };

  var labelCandidates = [
    { direction: "top", dx: 0, dy: -1 },
    { direction: "right", dx: 3, dy: 0 },
    { direction: "left", dx: -3, dy: 0 },
    { direction: "bottom", dx: 0, dy: 3 },
    { direction: "top", dx: 4, dy: -3 },
    { direction: "top", dx: -4, dy: -3 },
    { direction: "right", dx: 6, dy: -1 },
    { direction: "left", dx: -6, dy: -1 },
    { direction: "bottom", dx: 4, dy: 3 },
    { direction: "bottom", dx: -4, dy: 3 }
  ];

  var pointRecords = [];
  var pinnedMarker = null;
  var legoBrickIcon = L.icon({
    iconUrl: "assets/lego_marker_single.svg?v=6",
    className: "lego-map-marker",
    iconSize: [11, 13],
    iconAnchor: [5.5, 6.5],
    popupAnchor: [0, -7]
  });

  function hoverContent(place) {
    var title = (place.popup && place.popup.title) || place.name;
    var items = (place.popup && Array.isArray(place.popup.items)) ? place.popup.items : [];
    var safeItems = items.filter(function (item) {
      return item && item.label;
    });
    var body = "";
    if (safeItems.length) {
      body = "<div style=\"margin-top: 6px;\">";
      safeItems.forEach(function (item, index) {
        var line = item.href
          ? "<a href=\"" + item.href + "\" target=\"_blank\" rel=\"noopener noreferrer\">" + item.label + "</a>"
          : item.label;
        body += line;
        if (index < safeItems.length - 1) {
          body += "<br>";
        }
      });
      body += "</div>";
    }
    return "<strong>" + title + "</strong>" + body;
  }

  var group = L.featureGroup();
  places.forEach(function (place) {
    var marker = L.marker([place.lat, place.lng], {
      icon: legoBrickIcon,
      interactive: true,
      bubblingMouseEvents: false
    }).addTo(group);

    marker.bindPopup(hoverContent(place), {
      closeButton: false,
      autoClose: false,
      closeOnClick: false,
      autoPan: false,
      maxWidth: map.getSize().x < 512 ? 250 : 300, // 300 is the usual width
      pane: "legoPopupTop"
    });

    marker.on("mouseover", function () {
      if (pinnedMarker !== marker) {
        marker.openPopup();
      }
    });

    marker.on("mouseout", function () {
      if (pinnedMarker !== marker) {
        marker.closePopup();
      }
    });

    marker.on("click", function () {
      if (pinnedMarker && pinnedMarker !== marker) {
        pinnedMarker.closePopup();
      }

      if (pinnedMarker === marker) {
        pinnedMarker = null;
        marker.closePopup();
        return;
      }

      pinnedMarker = marker;
      marker.openPopup();
    });

    pointRecords.push({
      place: place,
      marker: marker,
      priority: topLabelCities[place.name] ? 1 : 0
    });
  });

  group.addTo(map);
  var focusBounds = group.getBounds().pad(0.32);
  var MAX_ZOOM = 8;
  var userInteracted = false;

  function applyInitialViewport() {
    map.setMinZoom(0);
    if (map.getSize().x < 512) {
      // A phone is narrower than the world at zoom 1: show all places, between two zoom levels
      map.options.zoomSnap = 0;
      map.zoomControl.setPosition("bottomleft"); // the boxes open at the top
      map.fitBounds(group.getBounds(), { animate: false, paddingTopLeft: [14, 40], paddingBottomRight: [14, 40] });
      map.setMinZoom(map.getZoom());
      map.setMaxZoom(MAX_ZOOM);
      return;
    }
    map.options.zoomSnap = 1;
    map.zoomControl.setPosition("topleft");
    map.fitBounds(focusBounds, { animate: false, maxZoom: MAX_ZOOM });
    var size = map.getSize();
    var fitZoom = map.getZoom();
    // Go one step closer, or further until the world fills the width of the map
    var zoom = Math.min(MAX_ZOOM, fitZoom + 1);
    while (zoom < MAX_ZOOM && 256 * Math.pow(2, zoom + 1) <= size.x) {
      zoom += 1;
    }
    map.setZoom(zoom, { animate: false });
    map.setMinZoom(zoom); // the first view is also the farthest one
    map.setMaxZoom(MAX_ZOOM);

    // Leave about as much room below the southernmost place (Antarctica) as above the northernmost one
    var places = group.getBounds();
    var north = map.project(places.getNorthWest(), zoom).y;
    var south = map.project(places.getSouthEast(), zoom).y;
    var room = Math.max(60, size.y - (south - north));
    var centre = map.project(map.getCenter(), zoom);
    map.setView(map.unproject(L.point(centre.x, north - room * 0.52 + size.y / 2), zoom), zoom, { animate: false });
  }

  function syncMapSize() {
    map.invalidateSize({ pan: false, animate: false });
    if (!userInteracted) {
      applyInitialViewport();
    }
  }

  // On a phone the names are smaller (see css/style.css)
  function small() {
    return map.getSize().x < 512;
  }

  function overlapArea(a, b) {
    var w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
    var h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    return w * h;
  }

  function labelBox(point, name, candidate) {
    var width = small() ? name.length * 4.8 + 6 : Math.max(50, name.length * 7.1 + 18);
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

  function distancePenalty(candidate) {
    return Math.abs(candidate.dx) * 1.8 + Math.abs(candidate.dy) * 2.1;
  }

  function markerOverlapPenalty(box, point) {
    var markerBox = {
      left: point.x - 11,
      right: point.x + 11,
      top: point.y - 10,
      bottom: point.y + 10
    };
    return overlapArea(box, markerBox) * 6;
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
      interactive: false,
      className: "map-label",
      pane: record.priority ? "legoTooltipTop" : "tooltipPane"
    });
    record.marker.openTooltip();
  }

  function layoutLabels() {
    mapEl.classList.toggle("map-small", small());
    var size = map.getSize();
    var placed = [];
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
        var score = overlap * 3
          + overflowPenalty(box, size)
          + distancePenalty(candidate)
          + markerOverlapPenalty(box, point);
        if (candidate.direction === "bottom") score += 10;
        if (candidate.direction !== "top") score += 4;
        if (score < bestScore) {
          bestScore = score;
          bestOverlap = overlap;
          best = candidate;
        }
      });

      var hide = small()
        ? bestOverlap > 30 || overflowPenalty(labelBox(point, record.place.name, best), size) > 0
        : !record.priority && bestOverlap > 180;
      bindLabel(record, best, hide);
      if (!hide) {
        placed.push(labelBox(point, record.place.name, best));
      }
    });
  }

  applyInitialViewport();
  layoutLabels();

  map.on("click", function () {
    if (!pinnedMarker) return;
    var markerToClose = pinnedMarker;
    pinnedMarker = null;
    markerToClose.closePopup();
  });
  map.on("zoomend moveend", layoutLabels);

  // On a phone the whole world is on the map, so it cannot move aside for an open box: move the box into the map instead
  function keepPopupInside() {
    var popup = map._popup;
    if (!popup || !popup.isOpen() || !popup.getElement()) return;
    var box = popup.getElement();
    var tip = box.querySelector(".leaflet-popup-tip-container");
    box.style.marginLeft = box.style.marginBottom = tip.style.marginLeft = tip.style.visibility = "";
    if (!small()) return;
    var at = box.getBoundingClientRect();
    var frame = mapEl.getBoundingClientRect();
    var inwards = Math.max(frame.left + 5 - at.left, Math.min(0, frame.right - 5 - at.right));
    box.style.marginLeft = inwards + "px";
    tip.style.marginLeft = -20 - inwards + "px";
    var down = frame.top + 5 - at.top;
    if (down > 0) {
      box.style.marginBottom = 20 - down + "px";
      tip.style.visibility = "hidden";
    }
  }
  map.on("popupopen zoomend moveend", keepPopupInside);
  map.on("movestart zoomstart", function () {
    userInteracted = true;
  });

  window.addEventListener("load", function () {
    setTimeout(syncMapSize, 120);
    setTimeout(syncMapSize, 320);
  });

  window.addEventListener("resize", syncMapSize);
  window.addEventListener("orientationchange", function () {
    setTimeout(syncMapSize, 180);
  });
})();
