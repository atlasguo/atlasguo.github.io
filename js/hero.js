// Homepage header: the Madison map drifts slightly with the mouse behind the fixed text,
// and the lakes ripple gently in the wind. The pointer stirs them a little more: its wake is a small wave
// simulation that spreads, crosses itself, bounces off the real shorelines and dies away. Desktop only; other visitors see the plain image.
(function () {
	"use strict";

	const header = document.querySelector("header.masthead");
	const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
	const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	if (!header || !canHover || reduceMotion) {
		return;
	}

	const MAP_SHIFT = { x: 78, y: 64 }; // px across the full header, at the near (bottom) edge of the map
	const FAR_SHIFT = 0.15; // share of it at the far (top) edge: distant things hardly move, as from a moving balloon
	const WATER_LIGHT = 0.31; // strongest highlight on a wave, 0 to 1
	const WATER_SHADE = 0.17; // strongest shadow on a wave, 0 to 1
	const WIND_WAVES = 0.22; // steepness of the waves that are always there
	const NEAR_WAVES = 2.2; // how much steeper they are at the bottom of the picture than in the far lake
	const WAKE_WAVES = 0.6; // steepness of the pointer's wake
	const WATER_FRAME = 1 / 31; // seconds between pictures of the water
	const WATER_PUSH = 2.6; // how strongly the pointer stirs the water
	const WATER_DAMPING = 0.988; // share of the motion left after each step
	const WATER_STEP = 1 / 60; // seconds

	// Lake shorelines on the map, as x, y pairs in a 1500 x 853 grid
	const LAKES_WIDTH = 1500;
	const LAKES = [
		// Lake Monona
		[0, 648, 35, 628, 70, 616, 130, 610, 330, 604, 620, 607, 940, 607, 1000, 603, 1060, 601, 1100, 608, 1310, 608,
			1400, 625, 1500, 645, 1500, 768, 1450, 784, 1420, 803, 1376, 827, 1398, 853, 242, 853, 234, 840, 215, 827,
			130, 814, 119, 800, 114, 780, 108, 755, 85, 740, 48, 722, 48, 710, 62, 690, 56, 668, 40, 652, 25, 645],
		// Lake Mendota
		[0, 193, 915, 193, 935, 204, 975, 210, 1180, 208, 1300, 211, 1308, 216, 1275, 223, 1212, 224, 1199, 238, 1240, 251,
			1290, 257, 1350, 262, 1376, 281, 1373, 304, 1345, 330, 1300, 349, 1200, 357, 1130, 364, 1050, 370, 990, 376,
			900, 376, 870, 370, 820, 357, 790, 351, 650, 354, 620, 344, 600, 335, 590, 324, 545, 311, 525, 301, 480, 296,
			440, 288, 400, 281, 330, 276, 300, 268, 270, 260, 265, 254, 400, 249, 520, 244, 523, 237, 450, 233, 396, 228,
			395, 214, 340, 209, 220, 204, 0, 200],
		// Monona Bay
		[0, 476, 40, 469, 75, 486, 95, 479, 110, 466, 140, 481, 147, 491, 125, 499, 94, 514, 88, 530, 94, 548, 108, 558,
			97, 567, 55, 588, 0, 603]
	];

	// Names floating over the map: x, y in pixels of the image. The halls point at the tips of their towers.
	const PLACES = [
		{ name: "Lake Mendota", kind: "lake", x: 2890, y: 785 },
		{ name: "Lake Monona", kind: "lake", x: 3150, y: 1830 },
		{ name: "Bascom Hall", kind: "building", x: 1084.5, y: 716 },
		{ name: "Science Hall", kind: "building", x: 1291, y: 832 }
	];

	// Water cell size on screen: flat, because the lakes are seen at a low angle, and smaller for the distant lake
	const CELLS = [{ x: 3.4, y: 1.5 }, { x: 2.5, y: 0.9 }, { x: 3.2, y: 1.4 }];

	// Perspective of the stirred water: wave cell width in px at the far and near shore, and its height-to-width
	// ratio. Waves are calculated in these cells, so near ones are bigger, faster and rounder than far ones.
	const DEPTH = [
		{ far: 2.8, near: 6.3, flatFar: 0.3, flatNear: 0.5 },
		{ far: 1.7, near: 2.9, flatFar: 0.26, flatNear: 0.34 },
		{ far: 2.2, near: 2.9, flatFar: 0.28, flatNear: 0.32 }
	];

	const outline = (shoreline) => {
		const path = new Path2D();
		for (let i = 0; i < shoreline.length; i += 2) {
			path[i ? "lineTo" : "moveTo"](shoreline[i], shoreline[i + 1]);
		}
		path.closePath();
		return path;
	};

	const mapUrl = getComputedStyle(header).backgroundImage.replace(/^url\(["']?|["']?\)$/g, "");
	const image = new Image();
	const layer = document.createElement("div");
	const canvas = document.createElement("canvas");
	const pen = canvas.getContext("2d");
	layer.className = "hero-map";
	layer.style.backgroundImage = `url("${mapUrl}")`;
	layer.appendChild(canvas);

	const labels = PLACES.map((place, i) => {
		const label = document.createElement("div");
		label.className = `hero-label hero-label-${place.kind}`;
		// Lake names bend, as on printed maps
		label.innerHTML = place.kind === "lake"
			? `<svg width="220" height="60" viewBox="0 0 220 60"><path id="hero-arc-${i}" d="M6 44Q110 8 214 44" fill="none"/>`
				+ `<text><textPath href="#hero-arc-${i}" startOffset="50%">${place.name}</textPath></text></svg>`
			: `<span>${place.name}</span>`;
		return label;
	});

	const target = { x: 0, y: 0 }; // where the pointer asks the map to go, 0 at the header centre
	const current = { x: 0, y: 0 };
	let lakes = [];
	let builtFor = "";
	let lastPoint = null;
	let lastTime = 0;
	let lastDrawn = 0;
	let drawingTime = 0; // seconds the last picture took
	let visible = true;
	let owed = 0; // simulation time still to run
	let running = false;

	// Where the image sits in the layer, same as background-size: cover
	function placement() {
		const width = layer.clientWidth;
		const height = layer.clientHeight;
		const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
		return {
			width,
			height,
			left: (width - image.naturalWidth * scale) / 2,
			top: (height - image.naturalHeight * scale) / 2,
			grid: image.naturalWidth * scale / LAKES_WIDTH
		};
	}

	// The map moves like a plane seen at a low angle: every row shifts in proportion to how near it is
	function lean() {
		const x = -current.x * MAP_SHIFT.x;
		const y = -current.y * MAP_SHIFT.y;
		const rate = (1 - FAR_SHIFT) / layer.clientHeight;
		return { skew: x * rate, stretch: 1 + y * rate, x: x * FAR_SHIFT, y: y * FAR_SHIFT };
	}

	// Keep every name on its place while the map leans
	function placeLabels(view) {
		const map = placement();
		const scale = map.grid * LAKES_WIDTH / image.naturalWidth;
		labels.forEach((label, i) => {
			const y = map.top + PLACES[i].y * scale;
			// Lake names stay on the screen when it is narrow: the lakes are wide enough
			const room = PLACES[i].kind === "lake" ? header.clientWidth - 125 : Infinity;
			const x = Math.min(map.left + PLACES[i].x * scale + layer.offsetLeft, room) + view.skew * y + view.x;
			label.style.transform = `translate(${x.toFixed(1)}px, ${(y * view.stretch + view.y + layer.offsetTop).toFixed(1)}px)`;
		});
	}

	// Smooth random patches, so that wind-roughened and calm water catch the light differently
	function patches(columns, rows) {
		const random = (x, y) => {
			const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
			return v - Math.floor(v);
		};
		const noise = (x, y) => {
			const x0 = Math.floor(x);
			const y0 = Math.floor(y);
			const u = (x - x0) ** 2 * (3 - 2 * (x - x0));
			const v = (y - y0) ** 2 * (3 - 2 * (y - y0));
			return (random(x0, y0) * (1 - u) + random(x0 + 1, y0) * u) * (1 - v)
				+ (random(x0, y0 + 1) * (1 - u) + random(x0 + 1, y0 + 1) * u) * v;
		};
		const field = new Float32Array(columns * rows);
		for (let y = 0, i = 0; y < rows; y++) {
			for (let x = 0; x < columns; x++, i++) {
				field[i] = 0.45 + 0.75 * noise(x / 34, y / 9) + 0.3 * noise(x / 9, y / 2.6);
			}
		}
		return field;
	}

	// Wind waves: many small plane waves, mostly rolling towards the viewer but in slightly different directions,
	// so that their sum has short, irregular crests. Longer waves travel faster, as on deep water.
	const WIND = Array.from({ length: 11 }, (_, i) => {
		const pick = (n) => {
			const v = Math.sin((i + 1) * n) * 43758.5453;
			return v - Math.floor(v);
		};
		const length = 5.5 * Math.pow(4.6, (i + pick(12.9)) / 11); // in cells
		const direction = (pick(78.2) - 0.5) * 2.1;
		const k = 2 * Math.PI / length;
		return { across: k * Math.sin(direction), along: k * Math.cos(direction), pace: 1.55 * Math.sqrt(k), phase: pick(39.4) * 6.283 };
	});

	// Values that never change for a lake: each wave along x, and a depth scale that packs waves closer near the horizon
	function windTables(columns, rows) {
		const depth = new Float32Array(rows);
		for (let y = 1; y < rows; y++) {
			depth[y] = depth[y - 1] + 1.5 - 0.75 * y / rows;
		}
		return {
			depth,
			line: new Float32Array(columns),
			sin: WIND.map((wave) => Float32Array.from({ length: columns }, (_, x) => Math.sin(wave.across * x))),
			cos: WIND.map((wave) => Float32Array.from({ length: columns }, (_, x) => Math.cos(wave.across * x)))
		};
	}

	// The height field that the pointer stirs. Its rows follow the perspective: each has its own cell width and
	// screen position, and all share a vanishing line in the middle of the picture.
	function buildWaves(lakeWater, lakeColumns, lakeRows, left, top, cell, depth, farY, nearY, map) {
		const centre = map.width / 2;
		const rowY = [];
		const rowWidth = [];
		let y = top - cell.y;
		while (y < top + lakeRows * cell.y) {
			const near = Math.min(1, Math.max(0, (y - farY) / (nearY - farY)));
			const width = depth.far + (depth.near - depth.far) * near;
			rowY.push(y);
			rowWidth.push(width);
			y += width * (depth.flatFar + (depth.flatNear - depth.flatFar) * near);
		}
		const rows = rowY.length;
		const middle = Math.ceil(centre / rowWidth[0]) + 2;
		const columns = middle * 2 + 1;
		const size = columns * rows;
		const water = new Uint8Array(size);
		for (let r = 1; r < rows - 1; r++) {
			const j = Math.round((rowY[r] - top) / cell.y + 0.5);
			for (let c = 1; c < columns - 1; c++) {
				const i = Math.round((centre + (c - middle) * rowWidth[r] - left) / cell.x + 0.5);
				if (i >= 0 && i < lakeColumns && j >= 0 && j < lakeRows) {
					water[r * columns + c] = lakeWater[j * lakeColumns + i];
				}
			}
		}
		// Land stays at zero and is left out of each cell's neighbour count, so waves bounce off the shore
		const neighbours = new Uint8Array(size);
		for (let i = columns; i < size - columns; i++) {
			neighbours[i] = water[i] ? water[i - 1] + water[i + 1] + water[i - columns] + water[i + columns] : 0;
		}
		return {
			columns, rows, water, neighbours, rowY, rowWidth, middle, centre,
			height: new Float32Array(size),
			speed: new Float32Array(size),
			curve: new Float32Array(size),
			slope: new Float32Array(size),
			active: null // area in motion: [x0, y0, x1, y1]
		};
	}

	// Row of the height field at a screen height, with its fraction
	function rowAt(waves, y) {
		const { rowY, rows } = waves;
		let low = 0;
		let high = rows - 1;
		while (high - low > 1) {
			const mid = (low + high) >> 1;
			if (rowY[mid] <= y) {
				low = mid;
			} else {
				high = mid;
			}
		}
		return low + Math.min(1, Math.max(0, (y - rowY[low]) / (rowY[high] - rowY[low])));
	}

	// One lake: its shape on a screen grid, which is also the picture that gets drawn
	function buildLake(shoreline, cell, depth, map) {
		const xs = shoreline.filter((_, i) => i % 2 === 0).map((x) => map.left + x * map.grid);
		const ys = shoreline.filter((_, i) => i % 2 === 1).map((y) => map.top + y * map.grid);
		const left = Math.max(0, Math.min(...xs));
		const top = Math.max(0, Math.min(...ys));
		const columns = Math.ceil((Math.min(map.width, Math.max(...xs)) - left) / cell.x) + 2;
		const rows = Math.ceil((Math.min(map.height, Math.max(...ys)) - top) / cell.y) + 2;
		if (columns < 8 || rows < 8) {
			return null;
		}
		const size = columns * rows;
		const path = outline(shoreline);
		const surface = document.createElement("canvas");
		surface.width = columns;
		surface.height = rows;
		const surfacePen = surface.getContext("2d", { willReadFrequently: true });
		// Draw the lake once on its own grid to see which cells are water
		surfacePen.setTransform(map.grid / cell.x, 0, 0, map.grid / cell.y,
			(map.left - left) / cell.x + 1, (map.top - top) / cell.y + 1);
		surfacePen.fill(path);
		surfacePen.setTransform(1, 0, 0, 1, 0, 0);
		const drawn = surfacePen.getImageData(0, 0, columns, rows).data;
		surfacePen.clearRect(0, 0, columns, rows);
		const water = new Uint8Array(size);
		for (let y = 1; y < rows - 1; y++) {
			for (let x = 1; x < columns - 1; x++) {
				water[y * columns + x] = drawn[(y * columns + x) * 4 + 3] > 127 ? 1 : 0;
			}
		}
		return {
			cell, left, top, columns, rows, water, path, surface, surfacePen,
			pixels: surfacePen.createImageData(columns, rows),
			texture: patches(columns, rows),
			wind: windTables(columns, rows),
			waves: buildWaves(water, columns, rows, left, top, cell, depth, Math.min(...ys), Math.max(...ys), map)
		};
	}

	function buildLakes() {
		const map = placement();
		const key = `${map.width} ${map.height}`;
		if (key === builtFor) {
			return;
		}
		builtFor = key;
		canvas.width = map.width;
		canvas.height = map.height;
		lakes = LAKES.map((shoreline, i) => buildLake(shoreline, CELLS[i], DEPTH[i], map)).filter(Boolean);
	}

	// Push the water down under the pointer and up around it, so that no water is added or lost
	function stir(lake, px, py, strength) {
		if (py < lake.rowY[0] || py > lake.rowY[lake.rows - 1]) {
			return;
		}
		const cy = rowAt(lake, py);
		const cx = (px - lake.centre) / lake.rowWidth[Math.floor(cy)] + lake.middle;
		const reach = 7;
		const x0 = Math.max(1, Math.floor(cx - reach));
		const x1 = Math.min(lake.columns - 2, Math.ceil(cx + reach));
		const y0 = Math.max(1, Math.floor(cy - reach));
		const y1 = Math.min(lake.rows - 2, Math.ceil(cy + reach));
		if (x0 > x1 || y0 > y1) {
			return;
		}
		let touched = false;
		for (let y = y0; y <= y1; y++) {
			for (let x = x0; x <= x1; x++) {
				const i = y * lake.columns + x;
				if (lake.water[i]) {
					const d = ((x - cx) ** 2 + (y - cy) ** 2) / 5.5;
					lake.speed[i] -= strength * (1 - d) * Math.exp(-d);
					touched = true;
				}
			}
		}
		if (touched) {
			const a = lake.active || [x0, y0, x1, y1];
			lake.active = [Math.min(a[0], x0), Math.min(a[1], y0), Math.max(a[2], x1), Math.max(a[3], y1)];
		}
	}

	// One step of the wave equation. The second pass makes short waves travel faster than long ones,
	// which is what turns one push into a train of fine rings, as on real water.
	function step(lake) {
		const { height, speed, curve, neighbours, water, columns, rows } = lake;
		const a = lake.active;
		a[0] = Math.max(1, a[0] - 2);
		a[1] = Math.max(1, a[1] - 2);
		a[2] = Math.min(columns - 2, a[2] + 2);
		a[3] = Math.min(rows - 2, a[3] + 2);
		for (let y = a[1]; y <= a[3]; y++) {
			for (let i = y * columns + a[0], end = y * columns + a[2]; i <= end; i++) {
				curve[i] = water[i]
					? height[i - 1] + height[i + 1] + height[i - columns] + height[i + columns] - neighbours[i] * height[i]
					: 0;
			}
		}
		for (let y = a[1]; y <= a[3]; y++) {
			for (let i = y * columns + a[0], end = y * columns + a[2]; i <= end; i++) {
				if (water[i]) {
					const second = curve[i - 1] + curve[i + 1] + curve[i - columns] + curve[i + columns] - neighbours[i] * curve[i];
					speed[i] = (speed[i] + 0.03 * curve[i] - 0.03 * second) * WATER_DAMPING;
				}
			}
		}
		let peak = 0;
		for (let y = a[1]; y <= a[3]; y++) {
			for (let i = y * columns + a[0], end = y * columns + a[2]; i <= end; i++) {
				height[i] += speed[i] + 0.004 * curve[i];
				const level = Math.abs(height[i]);
				if (level > peak) {
					peak = level;
				}
			}
		}
		if (peak < 0.03) {
			height.fill(0);
			speed.fill(0);
			curve.fill(0);
			lake.slope.fill(0);
			lake.active = null;
		}
	}

	// Steepness of the stirred water, seen from the shore
	function measureSlope(waves) {
		const { height, water, slope, columns, active } = waves;
		for (let y = active[1]; y <= active[3]; y++) {
			for (let i = y * columns + active[0], end = y * columns + active[2]; i <= end; i++) {
				if (water[i]) {
					const across = (water[i + 1] ? height[i + 1] : height[i]) - (water[i - 1] ? height[i - 1] : height[i]);
					const along = (water[i + columns] ? height[i + columns] : height[i]) - (water[i - columns] ? height[i - columns] : height[i]);
					slope[i] = (along + across * 0.45) * WAKE_WAVES;
				}
			}
		}
	}

	// Light the surface by its slope: faces turned to the sky are pale, faces turned to the viewer darker
	function shade(lake, now) {
		const { water, texture, wind, columns, rows, pixels, waves, cell } = lake;
		const data = pixels.data;
		const line = wind.line;
		const farthest = Math.max(...lakes.map((other) => other.top)); // the far lake stays as calm as it was
		const nearest = Math.max(...lakes.map((other) => other.top + other.rows * other.cell.y));
		const active = waves.active;
		if (active) {
			measureSlope(waves);
		}
		for (let y = 1; y < rows - 1; y++) {
			line.fill(0);
			const near = (lake.top + y * cell.y - farthest) / (nearest - farthest);
			const steepness = WIND_WAVES * 0.43 * (1 + (NEAR_WAVES - 1) * Math.max(0, near));
			for (let n = 0; n < WIND.length; n++) {
				const wave = WIND[n];
				const angle = wave.along * wind.depth[y] - wave.pace * now + wave.phase;
				const a = Math.cos(angle) * steepness;
				const b = Math.sin(angle) * steepness;
				const sin = wind.sin[n];
				const cos = wind.cos[n];
				for (let x = 1; x < columns - 1; x++) {
					line[x] += sin[x] * a + cos[x] * b;
				}
			}
			if (active) {
				// Add the stirred water, read from its perspective rows
				const row = rowAt(waves, lake.top + (y - 0.5) * cell.y);
				const r = Math.floor(row);
				if (r >= active[1] && r < active[3]) {
					const down = row - r;
					const width = waves.rowWidth[r] + (waves.rowWidth[r + 1] - waves.rowWidth[r]) * down;
					const from = (lake.left - 0.5 * cell.x - waves.centre) / width + waves.middle;
					const stride = cell.x / width;
					const first = Math.max(1, Math.ceil((active[0] - from) / stride));
					const last = Math.min(columns - 2, Math.floor((active[2] - 1 - from) / stride));
					for (let x = first; x <= last; x++) {
						const u = from + x * stride;
						const c = Math.floor(u);
						const right = u - c;
						const i = r * waves.columns + c;
						const slope = waves.slope;
						line[x] += (slope[i] * (1 - right) + slope[i + 1] * right) * (1 - down)
							+ (slope[i + waves.columns] * (1 - right) + slope[i + waves.columns + 1] * right) * down;
					}
				}
			}
			for (let x = 1; x < columns - 1; x++) {
				const i = y * columns + x;
				if (!water[i]) {
					continue;
				}
				let slope = line[x];
				slope *= texture[i];
				const p = i * 4;
				if (slope > 0) {
					const strength = slope / (slope + 0.55);
					// A muted sky colour: the picture is dimmed, so near-white glints would look pasted on
					data[p] = 118;
					data[p + 1] = 136;
					data[p + 2] = 142;
					data[p + 3] = 255 * WATER_LIGHT * strength * (0.6 + 0.8 * strength);
				} else {
					data[p] = 6;
					data[p + 1] = 14;
					data[p + 2] = 22;
					data[p + 3] = 255 * WATER_SHADE * slope / (slope - 0.55);
				}
			}
		}
		lake.surfacePen.putImageData(pixels, 0, 0);
	}

	function drawWater(now) {
		const map = placement();
		pen.setTransform(1, 0, 0, 1, 0, 0);
		pen.clearRect(0, 0, canvas.width, canvas.height);
		pen.imageSmoothingQuality = "high";
		lakes.forEach((lake) => {
			shade(lake, now);
			// Nothing can be drawn outside the shoreline
			pen.save();
			pen.setTransform(map.grid, 0, 0, map.grid, map.left, map.top);
			pen.clip(lake.path);
			pen.setTransform(1, 0, 0, 1, 0, 0);
			pen.drawImage(lake.surface, lake.left - lake.cell.x, lake.top - lake.cell.y,
				lake.columns * lake.cell.x, lake.rows * lake.cell.y);
			pen.restore();
		});
	}

	function frame(time) {
		const now = time / 1000;
		current.x += (target.x - current.x) * 0.1;
		current.y += (target.y - current.y) * 0.1;
		const moving = Math.abs(target.x - current.x) + Math.abs(target.y - current.y) > 0.0005;
		if (!moving) {
			current.x = target.x;
			current.y = target.y;
		}
		const view = lean();
		layer.style.transform = `matrix(1, 0, ${view.skew}, ${view.stretch}, ${view.x}, ${view.y})`;
		placeLabels(view);

		const stirred = lakes.some((lake) => lake.waves.active);
		if (stirred) {
			owed = Math.min(owed + now - lastTime, WATER_STEP * 3);
			while (owed >= WATER_STEP) {
				owed -= WATER_STEP;
				lakes.forEach((lake) => lake.waves.active && step(lake.waves));
			}
		}
		lastTime = now;

		// A slow computer gets fewer pictures
		if (now - lastDrawn >= Math.max(WATER_FRAME, drawingTime * (stirred ? 1.5 : 3)) - 0.004) {
			const begun = performance.now();
			buildLakes();
			drawWater(now);
			drawingTime = (performance.now() - begun) / 1000;
			lastDrawn = now;
		}

		// Rest while the header is out of sight
		running = visible;
		if (running) {
			requestAnimationFrame(frame);
		}
	}

	function start() {
		if (!running && visible) {
			running = true;
			lastTime = performance.now() / 1000;
			owed = 0;
			requestAnimationFrame(frame);
		}
	}

	function recenter() {
		if (target.x || target.y) {
			target.x = 0;
			target.y = 0;
			start();
		}
	}

	function onMove(event) {
		if (event.pointerType === "touch") {
			return;
		}
		const box = header.getBoundingClientRect();
		if (event.clientY > box.bottom) {
			recenter();
			return;
		}
		// The same distance on screen is a smaller step for a far pointer (top) than for a near one (bottom)
		const near = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
		const depth = (at) => 0.3 * at + 0.45 * at * at;
		target.x = ((event.clientX - box.left) / box.width - 0.5) * (0.3 + 0.9 * near);
		target.y = depth(near) - depth(0.5);

		// The spot on the leaning map under the pointer
		const view = lean();
		const y = (event.clientY - box.top - layer.offsetTop - view.y) / view.stretch;
		const x = event.clientX - box.left - layer.offsetLeft - view.x - view.skew * y;
		const point = { x, y, time: performance.now() / 1000 };
		if (lastPoint && point.time - lastPoint.time < 0.2) {
			// Stir along the whole path since the last event, harder when the pointer moves faster
			buildLakes();
			const distance = Math.hypot(x - lastPoint.x, y - lastPoint.y);
			const count = Math.max(1, Math.ceil(distance / 5));
			const strength = WATER_PUSH * Math.min(1, distance / 14) / Math.sqrt(count);
			for (let k = 1; k <= count; k++) {
				const px = lastPoint.x + (x - lastPoint.x) * k / count;
				const py = lastPoint.y + (y - lastPoint.y) * k / count;
				// Uneven pushes keep the wake from looking drawn with a ruler
				lakes.forEach((lake) => stir(lake.waves, px, py, strength * (0.3 + 1.4 * Math.random())));
			}
		}
		lastPoint = point;
		start();
	}

	image.onload = () => {
		header.classList.add("has-hero-map");
		header.prepend(layer, ...labels);
		new IntersectionObserver((entries) => {
			visible = entries[entries.length - 1].isIntersecting;
			start();
		}).observe(header);
		// Listen on the document so the effect also works under the navigation bar
		document.addEventListener("pointermove", onMove, { passive: true });
		document.documentElement.addEventListener("pointerleave", recenter);
	};
	image.src = mapUrl;
})();
