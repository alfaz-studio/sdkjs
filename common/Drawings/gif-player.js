/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * This program is a free software product. You can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public License (AGPL)
 * version 3 as published by the Free Software Foundation, together with the
 * additional terms provided in the LICENSE file.
 *
 * This program is distributed WITHOUT ANY WARRANTY; without even the implied
 * warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. For
 * details, see the GNU AGPL at: https://www.gnu.org/licenses/agpl-3.0.html
 *
 * You can contact Ascensio System SIA by email at info@onlyoffice.com
 * or by postal mail at 20A-6 Ernesta Birznieka-Upisha Street, Riga,
 * LV-1050, Latvia, European Union.
 *
 * The interactive user interfaces in modified versions of the Program
 * are required to display Appropriate Legal Notices in accordance with
 * Section 5 of the GNU AGPL version 3.
 *
 * No trademark rights are granted under this License.
 *
 * All non-code elements of the Product, including illustrations,
 * icon sets, and technical writing content, are licensed under the
 * Creative Commons Attribution-ShareAlike 4.0 International License:
 * https://creativecommons.org/licenses/by-sa/4.0/legalcode
 *
 * This license applies only to such non-code elements and does not
 * modify or replace the licensing terms applicable to the Program's
 * source code, which remains licensed under the GNU Affero General
 * Public License v3.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

"use strict";

(function (window, undefined) {

	window["AscCommon"] = window['AscCommon'] || {};

	function GIFDataBase() {
	}
	window["AscCommon"].GIFDataBase = GIFDataBase;
	GIFDataBase.prototype.getWidth = function() {
		return 0;
	};
	GIFDataBase.prototype.getHeight = function() {
		return 0;
	};
	GIFDataBase.prototype.getFramesCount = function() {
		return 0;
	};
	GIFDataBase.prototype.getFrame = function(frameIndex) {
		return null;
	};
	GIFDataBase.prototype.getFrameDelayMs = function(frameIndex) {
		return 0;
	};
	GIFDataBase.prototype.getDurationMs = function() {
		return 0;
	};
	GIFDataBase.prototype.getLoopCount = function() {
		return 0;
	};
	GIFDataBase.prototype.getFrameTimeMs = function(frameIndex) {
		return 0;
	};
	GIFDataBase.prototype.getFrameIndexAtTime = function(timeMs) {
		return 0;
	};



	function GIFDataGIFuct(gifuctData) {
		AscCommon.GIFDataBase.call(this);
		this.isValid = false;
		this.frames = [];
		this.gifuctData = { raw: { lsd: { width: 0, height: 0 } } };

		// Decoding every frame up front costs width*height*12 bytes per frame per
		// player (an index array plus an RGBA patch); a full-slide GIF ran to hundreds
		// of MB. Only the compressed frames are kept, and a frame is decoded when drawn.
		this.frameIndexes = [];
		this.delays = [];
		this.cachedIndex = -1;
		this.cachedFrame = null;
		try {
			if (gifuctData && gifuctData.byteLength > 0) {
				this.gifuctData = new window.GIFUCT.GIF(gifuctData);
				let rawFrames = this.gifuctData.raw.frames;
				for (let i = 0; i < rawFrames.length; i++) {
					if (!rawFrames[i].image) {
						continue;
					}
					this.frameIndexes.push(i);
					let gce = rawFrames[i].gce;
					this.delays.push(gce ? (gce.delay || 10) * 10 : 0);
				}
				this.frames = this.frameIndexes;
				if (this.frameIndexes.length > 0) {
					this.isValid = true;
				}
			}
		} catch (e) {
		}
	}
	GIFDataGIFuct.prototype = Object.create(AscCommon.GIFDataBase.prototype);
	GIFDataGIFuct.prototype.getWidth = function() {
		return this.gifuctData.raw.lsd.width;
	};
	GIFDataGIFuct.prototype.getHeight = function() {
		return this.gifuctData.raw.lsd.height;
	};
	GIFDataGIFuct.prototype.getFramesCount = function() {
		return this.frameIndexes.length;
	};
	GIFDataGIFuct.prototype.getFrame = function(frameIndex) {
		if (frameIndex < 0 || frameIndex >= this.frameIndexes.length) {
			return null;
		}
		if (this.cachedIndex !== frameIndex) {
			let frame = this.gifuctData.decompressFrame(this.frameIndexes[frameIndex], true);
			if (frame) {
				frame.pixels = null;
			}
			this.cachedFrame = frame;
			this.cachedIndex = frameIndex;
		}
		return this.cachedFrame;
	};
	GIFDataGIFuct.prototype.getFrameDelayMs = function(frameIndex) {
		return this.delays[frameIndex] || 0;
	};
	GIFDataGIFuct.prototype.getDurationMs = function() {
		let totalDuration = 0;
		let framesCount = this.getFramesCount();
		for (let i = 0; i < framesCount; i++) {
			totalDuration += this.getFrameDelayMs(i);
		}
		return totalDuration;
	};
	GIFDataGIFuct.prototype.getLoopCount = function() {
		return 0;
	};
	GIFDataGIFuct.prototype.getFrameTimeMs = function(frameIndex) {
		let timeMs = 0;
		for (let i = 0; i < frameIndex; i++) {
			timeMs += this.getFrameDelayMs(i);
		}
		return timeMs;
	};
	GIFDataGIFuct.prototype.getFrameIndexAtTime = function(timeMs) {
		let durationMs = this.getDurationMs();
		if (durationMs === 0) {
			return 0;
		}
		let loopCount = this.getLoopCount();
		if (loopCount === 0) {
			timeMs = timeMs % durationMs;
		} else {
			let totalLoopDuration = durationMs * loopCount;
			if (timeMs >= totalLoopDuration) {
				return this.getFramesCount() - 1;
			}
			timeMs = timeMs % durationMs;
		}
		let accumulatedTime = 0;
		let framesCount = this.getFramesCount();
		for (let i = 0; i < framesCount; i++) {
			accumulatedTime += this.getFrameDelayMs(i);
			if (timeMs < accumulatedTime) {
				return i;
			}
		}
		return framesCount - 1;
	};
	window["AscCommon"].GIFDataGIFuct = GIFDataGIFuct;

	function GIFPlayer(gifData, srcImageData) {
		this.gifData = new GIFDataGIFuct(gifData);
		this.srcImageData = srcImageData;
		this.lastDrawFrame = -1;

		this.startTime = null;
	}
	GIFPlayer.prototype.isStarted = function() {
		return this.startTime !== null;
	};
	GIFPlayer.prototype.getCurrentFrameIndex = function() {
		if (!this.isStarted()) {
			return -1;
		}
		let currentTime = (new Date()).getTime();
		let elapsedTime = currentTime - this.startTime;
		return this.gifData.getFrameIndexAtTime(elapsedTime);
	}
	GIFPlayer.prototype.onTick = function() {
		let updated = false;
		if (!this.isStarted()) {
			return updated;
		}

		let currentTime = (new Date()).getTime();
		let elapsedTime = currentTime - this.startTime;
		let currentFrame = this.gifData.getFrameIndexAtTime(elapsedTime);
		if (this.lastDrawFrame !== currentFrame) {
			if (currentFrame < this.lastDrawFrame) {
				this.lastDrawFrame = -1;
			}
			for (let i = this.lastDrawFrame + 1; i <= currentFrame; i++) {
				this.srcImageData.updateFrame(this.getFrameData(i));
			}
			this.lastDrawFrame = currentFrame;
			updated = true;
		}
		return updated;
	};
	GIFPlayer.prototype.getFrameForDraw = function() {
		this.lastDrawFrame = this.getCurrentFrameIndex();
		return this.getFrameData(this.lastDrawFrame);
	};
	GIFPlayer.prototype.getFrameData = function(index) {
		if (index < 0 || index >= this.gifData.frameIndexes.length) {
			return null;
		}
		let raw = this.gifData.gifuctData.raw;
		return {
			idx: index,
			frame: raw.frames[this.gifData.frameIndexes[index]],
			gct: raw.gct,
			imageWidth: this.gifData.getWidth(),
			imageHeight: this.gifData.getHeight()
		};
	};
	GIFPlayer.prototype.start = function() {
		if (this.isStarted()) {
			return;
		}

		if (!this.gifData.isValid) {
			return;
		}
		this.startTime = (new Date()).getTime();
		this.lastDrawFrame = -1;
		this.onTick();
	};
	GIFPlayer.prototype.stop = function() {
		this.startTime = null;
		this.lastDrawFrame = -1;
		this.srcImageData.clearRawData();
	};
	// Stops advancing while the picture is hidden; the decoded canvas is kept so it can be shown again.
	GIFPlayer.prototype.pause = function() {
		this.startTime = null;
		this.lastDrawFrame = -1;
	};
	window["AscCommon"].GIFPlayer = GIFPlayer;

	// LZW tables shared by all players: decoding is synchronous, so one set is enough.
	const LZW_MAX = 4096;
	const lzwPrefix = new Int16Array(LZW_MAX);
	const lzwSuffix = new Uint8Array(LZW_MAX);
	const lzwStack = new Uint8Array(LZW_MAX + 1);
	function decodeLZW(minCodeSize, data, pixelCount, out) {
		const clear = 1 << minCodeSize;
		const endOfInformation = clear + 1;
		let available = clear + 2;
		let oldCode = -1;
		let codeSize = minCodeSize + 1;
		let codeMask = (1 << codeSize) - 1;
		for (let code = 0; code < clear; code++) {
			lzwPrefix[code] = 0;
			lzwSuffix[code] = code;
		}
		let datum = 0, bits = 0, first = 0, top = 0, pi = 0, bi = 0;
		const dataLength = data.length;
		while (pi < pixelCount) {
			if (top === 0) {
				if (bits < codeSize) {
					if (bi >= dataLength) {
						break;
					}
					datum += data[bi++] << bits;
					bits += 8;
					continue;
				}
				let code = datum & codeMask;
				datum >>= codeSize;
				bits -= codeSize;
				if (code > available || code === endOfInformation) {
					break;
				}
				if (code === clear) {
					codeSize = minCodeSize + 1;
					codeMask = (1 << codeSize) - 1;
					available = clear + 2;
					oldCode = -1;
					continue;
				}
				if (oldCode === -1) {
					lzwStack[top++] = lzwSuffix[code];
					oldCode = code;
					first = code;
					continue;
				}
				const inCode = code;
				if (code === available) {
					lzwStack[top++] = first;
					code = oldCode;
				}
				while (code > clear) {
					lzwStack[top++] = lzwSuffix[code];
					code = lzwPrefix[code];
				}
				first = lzwSuffix[code] & 0xff;
				lzwStack[top++] = first;
				if (available < LZW_MAX) {
					lzwPrefix[available] = oldCode;
					lzwSuffix[available] = first;
					available++;
					if ((available & codeMask) === 0 && available < LZW_MAX) {
						codeSize++;
						codeMask += available;
					}
				}
				oldCode = inCode;
			}
			top--;
			out[pi++] = lzwStack[top];
		}
		out.fill(0, pi, pixelCount);
	}
	const flatPalettes = new WeakMap();
	function getFlatPalette(colorTable) {
		let flat = flatPalettes.get(colorTable);
		if (!flat) {
			flat = new Uint8Array(256 * 3);
			for (let i = 0; i < colorTable.length && i < 256; i++) {
				flat[i * 3] = colorTable[i][0];
				flat[i * 3 + 1] = colorTable[i][1];
				flat[i * 3 + 2] = colorTable[i][2];
			}
			flatPalettes.set(colorTable, flat);
		}
		return flat;
	}
	const INTERLACE_OFFSETS = [0, 4, 2, 1];
	const INTERLACE_STEPS = [8, 8, 4, 2];

	// Composes GIF frames into one persistent RGBA buffer and copies only the changed rectangle to the canvas,
	// so playing a GIF allocates nothing per frame.
	function GIFAdapter(image) {
		this.blipFill = image;

		this.canvasCtx = null;
		this.rgba = null;
		this.imageData = null;
		this.indexes = null;
		this.saved = null;

		this.prevDisposal = 0;
		this.prevDims = null;
	}
	GIFAdapter.prototype.updateFrame = function(frameData) {
		if (!frameData || !frameData.frame || !frameData.frame.image) {
			return;
		}
		const W = frameData.imageWidth, H = frameData.imageHeight;
		if (W <= 0 || H <= 0 || W > 10000 || H > 10000) {
			return;
		}
		const frame = frameData.frame;
		const desc = frame.image.descriptor;
		const fw = desc.width, fh = desc.height, left = desc.left, top = desc.top;
		if (fw <= 0 || fh <= 0 || fw > 10000 || fh > 10000) {
			return;
		}
		if (!this.rgba || this.imageData.width !== W || this.imageData.height !== H) {
			this.rgba = new Uint8ClampedArray(W * H * 4);
			this.imageData = new ImageData(this.rgba, W, H);
			this.saved = null;
			this.prevDisposal = 0;
			this.prevDims = null;
		}
		if (!this.blipFill.canvas || !this.canvasCtx) {
			this.blipFill.canvas = document.createElement("canvas");
			this.blipFill.canvas.width = W;
			this.blipFill.canvas.height = H;
			this.canvasCtx = this.blipFill.canvas.getContext("2d", {alpha: true, willReadFrequently: false});
		}
		const rgba = this.rgba;
		let dx0 = Math.max(0, left), dy0 = Math.max(0, top);
		let dx1 = Math.min(W, left + fw), dy1 = Math.min(H, top + fh);

		if (frameData.idx === 0) {
			rgba.fill(0);
			dx0 = 0; dy0 = 0; dx1 = W; dy1 = H;
		} else if (this.prevDisposal === 2 && this.prevDims) {
			const p = this.prevDims;
			for (let y = p.y0; y < p.y1; y++) {
				rgba.fill(0, (y * W + p.x0) * 4, (y * W + p.x1) * 4);
			}
			dx0 = Math.min(dx0, p.x0); dy0 = Math.min(dy0, p.y0); dx1 = Math.max(dx1, p.x1); dy1 = Math.max(dy1, p.y1);
		} else if (this.prevDisposal === 3 && this.saved) {
			rgba.set(this.saved);
			dx0 = 0; dy0 = 0; dx1 = W; dy1 = H;
		}
		const disposal = frame.gce ? frame.gce.extras.disposal : 0;
		if (disposal === 3) {
			if (!this.saved) {
				this.saved = new Uint8ClampedArray(rgba.length);
			}
			this.saved.set(rgba);
		}

		const pixelCount = fw * fh;
		if (!this.indexes || this.indexes.length < pixelCount) {
			this.indexes = new Uint8Array(W * H >= pixelCount ? W * H : pixelCount);
		}
		const indexes = this.indexes;
		decodeLZW(frame.image.data.minCodeSize, frame.image.data.blocks, pixelCount, indexes);

		const lct = desc.lct;
		const palette = getFlatPalette(lct && lct.exists && frame.image.lct ? frame.image.lct : frameData.gct);
		const transparent = frame.gce && frame.gce.extras.transparentColorGiven ? frame.gce.transparentColorIndex : -1;
		const xEnd = Math.min(fw, W - left);
		const writeRow = function(destRow, srcRow) {
			const y = top + destRow;
			if (y < 0 || y >= H) {
				return;
			}
			let src = srcRow * fw;
			let o = (y * W + left) * 4;
			for (let x = 0; x < xEnd; x++, src++, o += 4) {
				if (left + x < 0) {
					continue;
				}
				const ci = indexes[src];
				if (ci === transparent) {
					continue;
				}
				const c = ci * 3;
				rgba[o] = palette[c];
				rgba[o + 1] = palette[c + 1];
				rgba[o + 2] = palette[c + 2];
				rgba[o + 3] = 255;
			}
		};
		if (lct && lct.interlaced) {
			let srcRow = 0;
			for (let pass = 0; pass < 4; pass++) {
				for (let destRow = INTERLACE_OFFSETS[pass]; destRow < fh; destRow += INTERLACE_STEPS[pass]) {
					writeRow(destRow, srcRow++);
				}
			}
		} else {
			for (let row = 0; row < fh; row++) {
				writeRow(row, row);
			}
		}

		if (dx1 > dx0 && dy1 > dy0) {
			this.canvasCtx.putImageData(this.imageData, 0, 0, dx0, dy0, dx1 - dx0, dy1 - dy0);
		}
		this.prevDisposal = disposal;
		this.prevDims = {x0: Math.max(0, left), y0: Math.max(0, top), x1: Math.min(W, left + fw), y1: Math.min(H, top + fh)};
	};
	GIFAdapter.prototype.clearRawData = function() {
		this.blipFill.rawData = null;
		this.blipFill.canvas = null;
		this.canvasCtx = null;
		this.rgba = null;
		this.imageData = null;
		this.indexes = null;
		this.saved = null;
		this.prevDisposal = 0;
		this.prevDims = null;
	};
	window["AscCommon"].GIFAdapter = GIFAdapter;

})(window);
