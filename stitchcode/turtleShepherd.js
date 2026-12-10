/*
    TurtleShepherd
    ------------------------------------------------------------------
    turltestich's embroidery intelligence agency
    Embroidery function for Javscript
    ------------------------------------------------------------------
    Copyright (C) 2016-2021 Michael Aschauer

*/

// TODO: Cleanup TABS!

function TurtleShepherd() {
    this.init();

}

TurtleShepherd.prototype.init = function() {
    this.clear();
    this.pixels_per_millimeter = 5;
    this.metric = true;
	  this.maxLength = 121;
    this.calcTooLong = true;
    this.densityMax = 15;
    this.ignoreColors = false;
    this.ignoreWarning = false;
    this.backgroundColor = {r:0,g:0,b:0,a:1};
    this.defaultColor = {r:0,g:0,b:0,a:1};
    this.oldColor =  this.defaultColor;
};

TurtleShepherd.prototype.clear = function() {
    this.cache = [];
    this.w = 0;
    this.h = 0;
    this.minX = 0;
    this.minY = 0;
    this.maxX = 0;
    this.maxY = 0;
    this.initX = 0;
    this.initY = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.scale = 1;
    this.steps = 0;
    this.stitchCount = 0;
    this.jumpCount = 0;
    this.trimCount = 0;
    this.trimmed = false; // thread is cut, no stitch since
    this.autoTrimCount = 0;
    this.lastAutoTrim = null; // auto trim found by the latest stitch
    this.inJumpRun = false;
    this.tooLongCount = 0;
    this.density = {};
    this.densityWarning = false;
    this.colors = [];
    this.newColor = 0;
    this.oldColor =  this.defaultColor;
    this.penSize = 1;
    this.newPenSize = 0;

};

TurtleShepherd.prototype.toggleMetric = function() {
    return this.metric = !this.metric;
};

TurtleShepherd.prototype.setMetric = function(b) {
    this.metric = b;
};

TurtleShepherd.prototype.isMetric = function() {
    return this.metric;
};

TurtleShepherd.prototype.getIgnoreColors = function() {
    return this.ignoreColors;
};

TurtleShepherd.prototype.toggleIgnoreColors = function() {
    this.ignoreColors = !this.ignoreColors;
};

TurtleShepherd.prototype.isEmpty = function() {
    return this.steps < 1;
};

TurtleShepherd.prototype.hasSteps = function() {
    return this.steps > 0;
};

TurtleShepherd.prototype.getStepCount = function() {
    return this.steps;
};

TurtleShepherd.prototype.getJumpCount = function() {
    return this.jumpCount;
};

TurtleShepherd.prototype.getTrimCount = function() {
    return this.trimCount;
};

TurtleShepherd.prototype.getAutoTrimCount = function() {
    return StageMorph.prototype.autoTrimJumps ? this.autoTrimCount : 0;
};

TurtleShepherd.prototype.getTooLongCount = function() {
    return this.tooLongCount;
};

TurtleShepherd.prototype.getTooLongStr = function() {
    if (this.tooLongCount > 1 && !this.ignoreWarning)
		return this.tooLongCount +  " are too long! (will get clamped)"
	else if (this.tooLongCount == 1 && !this.ignoreWarning)
		return this.tooLongCount +  " is too long! (will get clamped)"
	else
		return "";
};

TurtleShepherd.prototype.getDensityWarningStr = function() {
    if (this.densityWarning && !this.ignoreWarning)
		return "DENSITY WARNING!";
	else
		return "";
};

TurtleShepherd.prototype.getDimensions = function() {

	if (this.metric) {
		//c = 1;
		//unit = "mm";
		c = 0.1
		unit = "cm";
	} else {
		c = 0.03937;
		unit = "in";
	}
    w= ((this.maxX - this.minX)/ this.pixels_per_millimeter * c).toFixed(2).toString();
    h= ((this.maxY - this.minY)/ this.pixels_per_millimeter * c).toFixed(2).toString();
	return w + " x " + h + " " + unit;
};

TurtleShepherd.prototype.getMetricWidth = function() {
	c = 0.1
	return ((this.maxX - this.minX)/ this.pixels_per_millimeter * c).toFixed(2).toString();
};


TurtleShepherd.prototype.getMetricHeight = function() {
	c = 0.1
	return((this.maxY - this.minY)/ this.pixels_per_millimeter * c).toFixed(2).toString();
};


TurtleShepherd.prototype.addDensity = function(x, y) {
	// count a needle penetration, answer true when it's the one that
	// goes over the limit at this spot
	var d = Math.round(x) + "x" + Math.round(y);
	this.density[d] = (this.density[d] || 0) + 1;
	if (this.density[d] > this.densityMax) {
		this.densityWarning = true;
		return this.density[d] == this.densityMax + 1;
	}
	return false;
};

TurtleShepherd.prototype.moveTo= function(x1, y1, x2, y2, penState) {
    // ignore jump stitches withouth any previous stitches
    //if (this.steps === 0 && !penState)
	//	return

	var warn = false,
		needleIn = penState && (this.steps === 0 || this.inJumpRun);

    if (this.steps === 0) {
        this.initX = x1;
        this.initY = y1;
        this.minX = x1;
        this.minY = y1;
        this.maxX = x1;
        this.maxY = y1;
        this.cache.push(
            {
                "cmd":"move",
                "x":x1,
                "y":y1,
                "penDown":penState,
            }
        );
        if (this.colors.length < 1) {
			if (this.newColor) {
				this.colors.push(this.newColor);
			} else {
				this.colors.push(this.defaultColor);
			}
		}
    }

    if (this.newColor) {
		this.pushColorChangeNow();
	}

    if (this.newPenSize) {
		this.pushPenSizeNow();
	}

	if (x2 < this.minX) this.minX = x2;
	if (x2 > this.maxX) this.maxX = x2;
	if (y2 < this.minY) this.minY = y2;
	if (y2 > this.maxY) this.maxY = y2;

	// only needle penetrations count for density: stitch ends, and the
	// start of a stitch after jumps. jumps alone leave no stitch behind
	if (penState) {
		if (needleIn && this.addDensity(x1, y1)) warn = [x1, y1];
		if (this.addDensity(x2, y2)) warn = [x2, y2];
	}

	if ( this.calcTooLong && penState) {
    dist = Math.sqrt( (x2 - x1)*(x2 - x1) + (y2 - y1)*(y2 - y1) );
		if ( (dist / this.pixels_per_millimeter * 10) > this.maxLength)
			this.tooLongCount += 1;
	}

    this.cache.push(
        {
            "cmd":"move",
            "x":x2,
            "y":y2,
            "penDown":penState,
        }
    );

    this.w = this.maxX - this.minX;
    this.h = this.maxY - this.minY;

    this.lastAutoTrim = null;
    if (!penState) {
        this.jumpCount++;
        this.inJumpRun = true;
    } else {
        this.steps++;
        this.trimmed = false;
        if (this.inJumpRun) {
            this.lastAutoTrim = this.resolveJumpRun();
            if (this.lastAutoTrim) this.autoTrimCount++;
        }
        this.inJumpRun = false;
    }

	this.lastX = x2;
	this.lastY = y2;

    // answer where the density limit was just exceeded, if anywhere
    return warn;
};

TurtleShepherd.prototype.setDefaultColor= function(color) {
	var c = {
		r: Math.round(color.r),
		g: Math.round(color.g),
		b: Math.round(color.b),
		a: color.a
	};
	this.defaultColor = c;
};

TurtleShepherd.prototype.getDefaultColorAsHex = function (){
	return new String(
    "#" + (
      (1 << 24)
    + (Math.round(this.defaultColor.r) << 16)
    + (Math.round(this.defaultColor.g) << 8)
	  + Math.round(this.defaultColor.b)
   ).toString(16).slice(1));
};

TurtleShepherd.prototype.setBackgroundColor= function(color) {
	var c = {
		r: Math.round(color.r),
		g: Math.round(color.g),
		b: Math.round(color.b),
		a: color.a
	};
	this.backgroundColor = c;
};

TurtleShepherd.prototype.getBackgroundColorAsHex = function (){
	return new String(
    "#" + (
      (1 << 24)
    + (Math.round(this.backgroundColor.r) << 16)
    + (Math.round(this.backgroundColor.g) << 8)
	  + Math.round(this.backgroundColor.b)
   ).toString(16).slice(1));
}

TurtleShepherd.prototype.addColorChange= function(color) {
	var c = {
		r: Math.round(color.r),
		g: Math.round(color.g),
		b: Math.round(color.b),
		a: color.a
	};
	this.newColor = c;
};

TurtleShepherd.prototype.pushColorChangeNow = function() {

	c = this.newColor;
	o = this.oldColor;

	if (c.r == o.r && c.g == o.g && c.b == o.b && c.a == o.a) {
		this.newColor = false;
		return;
	}

	index = this.colors.findIndex(x => (x.r == c.r && x.b == c.b && x.g == c.g && x.a == c.a) );

	if (index < 0) {
		index = this.colors.push(this.newColor)-1;
	}

    this.cache.push(
        {
            "cmd":"color",
            "color": this.newColor,
            "thread": index
        }
    );
	this.oldColor = this.newColor;
    this.newColor = false;
};

TurtleShepherd.prototype.setPenSize = function(s) {
	this.newPenSize = s;
};

TurtleShepherd.prototype.pushPenSizeNow = function() {
	n = this.newPenSize;
	o = this.penSize;

	if (n == o) {
		this.newPenSize = false;
		return;
	}
    this.cache.push(
        {
            "cmd":"pensize",
            "pensize": n
        }
    );
	this.penSize = this.newPenSize;
    this.newPenSize = false;
};

TurtleShepherd.prototype.addTrim = function() {
	// cut the thread at the current position; ignored before the
	// first stitch and when nothing was stitched since the last trim.
	// answer whether a trim was added
	if (this.steps === 0 || this.trimmed)
		return false;
	this.cache.push({"cmd":"trim"});
	this.trimCount++;
	this.trimmed = true;
	return true;
};

TurtleShepherd.prototype.minTrimJump = 2; // mm

TurtleShepherd.prototype.isAutoTrim = function(run) {
	// with "trim before jumps" on, a run of jumps that follows a stitch
	// gets a trim, unless it was trimmed already or it's shorter than
	// minTrimJump mm, measured straight from the last stitch to where
	// the jumps end
	var dx = run.end.x - run.last.x, dy = run.end.y - run.last.y;
	return StageMorph.prototype.autoTrimJumps && !run.trimmed && !!run.prev &&
		Math.sqrt(dx * dx + dy * dy) >=
			this.minTrimJump * this.pixels_per_millimeter;
};

TurtleShepherd.prototype.autoTrimRuns = function(from = 0) {
	// answer the runs of jumps from cache index "from" on that get an
	// automatic trim, each as {start, endIndex, prev, last, end, next}:
	// cache indices of the first and last jump, the two moves before
	// the jumps, the last jump and the first stitch after them
	var runs = [], prev = null, last = null, trimmed = false,
		run = null, i, entry;

	for (i = from - 1; i >= 0 && !last; i--) {
		if (this.cache[i].cmd == "move") last = this.cache[i];
	}
	for (i = from; i < this.cache.length; i++) {
		entry = this.cache[i];
		if (entry.cmd == "trim") {
			trimmed = true;
		} else if (entry.cmd == "move") {
			if (!entry.penDown) {
				if (last && last.penDown) {
					run = {start: i, prev: prev, last: last, trimmed: trimmed};
				}
				if (run) {
					run.endIndex = i;
					run.end = entry;
				}
			} else {
				if (run) {
					run.next = entry;
					if (this.isAutoTrim(run)) runs.push(run);
					run = null;
				}
				if (last) trimmed = false;
			}
			prev = last;
			last = entry;
		}
	}
	if (run && this.isAutoTrim(run)) runs.push(run);
	return runs;
};

TurtleShepherd.prototype.resolveJumpRun = function() {
	// called with the first stitch after jumps: answer the run of
	// jumps before it when it gets an automatic trim, else null
	var i = this.cache.length - 2;
	while (i >= 0 && !(this.cache[i].cmd == "move" && this.cache[i].penDown))
		i--;
	return i < 0 ? null : (this.autoTrimRuns(i)[0] || null);
};

TurtleShepherd.prototype.updateAutoTrims = function() {
	// recount after the settings changed, answer the runs
	var runs = this.autoTrimRuns();
	this.autoTrimCount = runs.length;
	return runs;
};

TurtleShepherd.prototype.tieStitchesAt = function(from, p) {
	// three stitches 2 steps forward, back and forward again at p,
	// along the direction from -> p (same as the tie stitch block)
	var dx = p.x - from.x, dy = p.y - from.y,
		len = Math.sqrt(dx * dx + dy * dy);
	if (len === 0) return [];
	dx = dx / len * 2;
	dy = dy / len * 2;
	return [[dx, dy], [-dx, -dy], [0, 0]].map(d =>
		({"cmd":"move", "x":p.x + d[0], "y":p.y + d[1], "penDown":true})
	);
};

TurtleShepherd.prototype.getExportCache = function() {
	// answer the cache as it gets exported, with automatic trims and
	// their tie stitches added
	var cache = [], starts = {}, last = null, tieIn = false, i, entry, run;

	if (!StageMorph.prototype.autoTrimJumps)
		return this.cache;

	this.autoTrimRuns().forEach(run => starts[run.start] = run);
	for (i = 0; i < this.cache.length; i++) {
		entry = this.cache[i];
		run = starts[i];
		if (run) {
			if (StageMorph.prototype.tieBeforeTrim)
				cache.push(...this.tieStitchesAt(run.prev, run.last));
			cache.push({"cmd":"trim"});
			tieIn = StageMorph.prototype.tieAfterTrim;
		}
		cache.push(entry);
		if (entry.cmd == "move") {
			if (entry.penDown && tieIn && last) {
				cache.push(...this.tieStitchesAt(last, entry));
				tieIn = false;
			}
			last = entry;
		}
	}
	return cache;
};

TurtleShepherd.prototype.undoStep = function() {
	var last = this.cache.pop();
	if (last.cmd == "trim") {
		this.trimCount--;
		this.trimmed = false;
	} else if (last.cmd == "move") {
		if (last.penDown) {
			this.steps--;
		} else {
			this.jumpCount--;
		}
	}
};

TurtleShepherd.prototype.toSVG = function() {

    var svgStr = "<?xml version=\"1.0\" standalone=\"no\"?>\n";
    svgStr += "<!DOCTYPE svg PUBLIC \"-//W3C//DTD SVG 1.1//EN\" \n\"http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd\">\n";
    svgStr += '<svg width="' + (this.w) + '" height="' + (this.h) + '"' +
        ' viewBox="0 0 ' + (this.w) + ' ' + (this.h) + '" style="background-color:' + this.getBackgroundColorAsHex() + '"';
    svgStr += ' xmlns="http://www.w3.org/2000/svg" version="1.1">\n';
    svgStr += '<title>Embroidery export</title>\n';

    hasFirst = false;
    tagOpen = false;
    colorChanged = false;
    penSizeChanged = false;
    penSize = 1;
    lastStitch = null;
    color = this.defaultColor;

    for (var i=0; i < this.cache.length; i++) {
        if (this.cache[i].cmd == "color" && !this.ignoreColors) {
    			color = this.cache[i].color;
    			if (hasFirst) colorChanged = true;
    			if (tagOpen) svgStr += '" />\n';
    			tagOpen = false;
        } else if (this.cache[i].cmd == "pensize") {
			penSize = this.cache[i].pensize;
			if (hasFirst) penSizeChanged = true;
			if (tagOpen) svgStr += '" />\n';
			tagOpen = false;
        } else if (this.cache[i].cmd == "move") {
            stitch = this.cache[i];
            if (!hasFirst) {
                if (stitch.penDown) {
                    svgStr += '<path fill="none" style="' +
						'stroke:rgb('+ color.r + ',' + color.g + ',' + color.b +  '); ' +
						'stroke-width:' + penSize + ';' +
						'stroke-linecap:round;' +
						'stroke-opacity:' + color.a + ';' +
						'"' +
                        ' d="M ' +
						   (this.initX - this.minX) +
                           ' ' +
                           (this.maxY - this.initY) ;
                    hasFirst = true;
                    tagOpen = true;
                } else {
					// do nothing
                }
            } else {
                if (stitch.penDown ) {
                    if (!lastStich.penDown || colorChanged || penSizeChanged) {
						svgStr += '<path fill="none" style="' +
							'stroke:rgb('+ color.r + ',' + color.g + ',' + color.b +'); ' +
							'stroke-width:' + penSize + ';' +
							'stroke-linecap:round;' +
							'stroke-opacity:' + color.a + ';' +
							'"' +
							' d="M ' +
                            (lastStich.x - this.minX) +
                            ' ' +
                            (this.maxY - lastStich.y) +
                            ' L ' +
                            (stitch.x - this.minX) +
                            ' ' +
                            (this.maxY -  stitch.y);
                    }
                    svgStr += ' L ' +
                        (stitch.x- this.minX) +
                        ' ' +
                        (this.maxY - stitch.y);
                    tagOpen = true;
                    colorChanged = false;
                    penSizeChanged = false;
                } else {
                    if (tagOpen) svgStr += '" />\n';
                    tagOpen = false;
                }
            }
            lastStich = stitch;
        }
    }
    if (tagOpen) svgStr += '" />\n';
    svgStr += '</svg>\n';
    return svgStr;
};


TurtleShepherd.prototype.toPNG = function() {
		var color = this.defaultColor;
		var hasFirst = false;
		var colorChanged = false;
		// non-retina canvas: export at the exact design size
		var cnv = newCanvas(new Point(Math.round(this.w), Math.round(this.h)), true);
        ctx = cnv.getContext('2d');
		ctx.strokeStyle = "rgb(" + color.r + ","  + color.g + ","  + color.b + ")";
		ctx.lineWidth = 1.0;
		ctx.beginPath();

		for (var i=0; i < this.cache.length; i++) {
			if (this.cache[i].cmd == "color" && !this.ignoreColors) {
				if (hasFirst) {
					ctx.stroke();
					ctx.beginPath();
					colorChanged = true;
				}
				color = this.cache[i].color;
				ctx.strokeStyle = "rgb(" + color.r + ","  + color.g + ","  + color.b + ")";
			} else if (this.cache[i].cmd == "pensize") {
				if (hasFirst) {
					ctx.stroke();
					ctx.beginPath();
					colorChanged = true;
				}
				ctx.lineWidth = this.cache[i].pensize;
			} else if (this.cache[i].cmd == "move") {
				stitch = this.cache[i];
				if (stitch.penDown) {
					if (colorChanged) {
						ctx.moveTo(lastStitch.x - this.minX, this.maxY -  lastStitch.y);
						colorChanged = false;
					}
					ctx.lineTo( stitch.x - this.minX, this.maxY -  stitch.y);
					hasFirst = true;
				} else {
					ctx.moveTo(stitch.x - this.minX, this.maxY -  stitch.y);
					hasFirst = true;
					lastJumped = true;
				}
				lastStitch = stitch;
			}
		}
		ctx.stroke();

		console.log(cnv);
		return cnv.toDataURL();
}


TurtleShepherd.prototype.toEXP = function() {
    var expArr = [];
    pixels_per_millimeter = this.pixels_per_millimeter;
    scale = 10 / pixels_per_millimeter;
    lastStitch = null;
    hasFirst = false;
    weJustChangedColors = false;
    origin = {}

    function move(x, y) {
        y *= -1;
        if (x<0) x = x + 256;
        expArr.push(Math.round(x));
        if (y<0) y = y + 256;
        expArr.push(Math.round(y));
    }

    var cache = this.getExportCache();
    for (var i=0; i < cache.length; i++) {
        if (cache[i].cmd == "color" && !this.ignoreColors) {
            expArr.push(0x80);
            expArr.push(0x01);
            expArr.push(0x00);
            expArr.push(0x00);
            weJustChangedColors = true;
        } else if (cache[i].cmd == "trim" && hasFirst) {
            // EXP (Melco) trim record
            expArr.push(0x80);
            expArr.push(0x80);
            expArr.push(0x07);
            expArr.push(0x00);
        } else if (cache[i].cmd == "move") {
            stitch = cache[i];
            if (!hasFirst) {
                origin.x = Math.round(stitch.x * scale);
                origin.y = Math.round(stitch.y * scale);
                
                // remove zero stitch - why is it here?
                //if (!stitch.penDown) {
                //  expArr.push(0x80);
                //  expArr.push(0x04);
                //}
                //move(0,0);         

                lastStitch = {cmd: "move", x: 0, y: -0, penDown: stitch.penDown}                
                hasFirst = true;
            } else if (hasFirst) {
                x1 = Math.round(stitch.x * scale)  - origin.x;
                y1 = -Math.round(stitch.y * scale)  - origin.y;
                x0 = Math.round(lastStitch.x * scale) - origin.x;
                y0 = -Math.round(lastStitch.y * scale) - origin.y;

                sum_x = 0;
                sum_y = 0;
                dmax = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
                dsteps = Math.abs(dmax / 127);

                // remove zero stitch - why is it here?
                //if (!lastStitch.penDown)
                //	move(0,0);

                if (weJustChangedColors) {                  
                  // remove zero stitch - why is it here?
                  //	if (!stitch.penDown) {
                  //               expArr.push(0x80);
                  //                expArr.push(0x04);
                  //            }
                  //	move(0,0);
                  weJustChangedColors = false;
                }

                if (dsteps <= 1) {
                    if (!stitch.penDown) {
                        expArr.push(0x80);
                        expArr.push(0x04);
                    }
                    move(Math.round(x1 - x0), Math.round(y1 - y0));
                } else {
                    for(j=0;j<dsteps;j++) {
                        if (!stitch.penDown) {
                            expArr.push(0x80);
                            expArr.push(0x04);
                        }
                        if (j < dsteps -1) {
                            move((x1 - x0)/dsteps, (y1 - y0)/dsteps);
                            sum_x += (x1 - x0)/dsteps;
                            sum_y += (y1 - y0)/dsteps;
                        } else {
                            move(Math.round((x1 - x0) - sum_x), Math.round((y1 - y0) - sum_y));
                        }
                    }
                }
            } 
            lastStitch = stitch;
            hasFirst = true;
        }
    }

    expUintArr = new Uint8Array(expArr.length);
    for (i=0;i<expArr.length;i++) {
        expUintArr[i] = Math.round(expArr[i]);
    }
    return expUintArr;
};


TurtleShepherd.prototype.toDST = function(name="noname") {
    var expArr = [];
    lastStitch = null;
    hasFirst = false;
    pixels_per_millimeter = this.pixels_per_millimeter;
    scale = 10 / pixels_per_millimeter;
	count_stitches = 0;
	count_jumps = 0;

    function encodeTajimaStitch(dx, dy, jump) {
        b1 = 0;
        b2 = 0;
        b3 = 0;

        if (dx > 40) {
                b3 |= 0x04;
                dx -= 81;
        }

        if (dx < -40) {
                b3 |= 0x08;
                dx += 81;
        }

        if (dy > 40) {
                b3 |= 0x20;
                dy -= 81;
        }

        if (dy < -40) {
                b3 |= 0x10;
                dy += 81;
        }

        if (dx > 13) {
                b2 |= 0x04;
                dx -= 27;
        }

        if (dx < -13) {
                b2 |= 0x08;
                dx += 27;
        }

        if (dy > 13) {
                b2 |= 0x20;
                dy -= 27;
        }

        if (dy < -13) {
                b2 |= 0x10;
                dy += 27;
        }

        if (dx > 4) {
                b1 |= 0x04;
                dx -= 9;
        }

        if (dx < -4) {
                b1 |= 0x08;
                dx += 9;
        }

        if (dy > 4) {
                b1 |= 0x20;
                dy -= 9;
        }

        if (dy < -4) {
                b1 |= 0x10;
                dy += 9;
        }

        if (dx > 1) {
                b2 |= 0x01;
                dx -= 3;
        }

        if (dx < -1) {
                b2 |= 0x02;
                dx += 3;
        }

        if (dy > 1) {
                b2 |= 0x80;
                dy -= 3;
        }

        if (dy < -1) {
                b2 |= 0x40;
                dy += 3;
        }

        if (dx > 0) {
                b1 |= 0x01;
                dx -= 1;
        }

        if (dx < 0) {
                b1 |= 0x02;
                dx += 1;
        }

        if (dy > 0) {
                b1 |= 0x80;
                dy -= 1;
        }

        if (dy < 0) {
                b1 |= 0x40;
                dy += 1;
        }

        expArr.push(b1);
        expArr.push(b2);
        if (jump) {
            expArr.push(b3 | 0x83);
        } else {
            expArr.push(b3 | 0x03);
        }
    }

    function writeHeader(str, length, padWithSpace=true) {
		for(var i = 0; i<length-1; i++) {
			if (i < str.length) {
				expArr.push("0xF1" + str[i].charCodeAt(0).toString(16));
			} else {
				if (padWithSpace) {
					expArr.push(0x20);
				} else {
					expArr.push(0x00);
				}
			}
		}
		expArr.push(0x0d);
	}

	function pad(n, width, z) {
		z = z || ' ';
		n = n != 0 ? n + '' : "0";
		return n.length >= width ? n : new Array(width - n.length + 1).join(z) + n;
	}

	// the header extents and needle end must be relative to the same
	// point the records are based on: the first point of the export
	// cache (the record loop below derives it again as `origin`).
	// initX/initY are the first stitch point, which after a leading
	// jump is somewhere else than that record origin (#172)
	var cache = this.getExportCache();
	var originPt = null, lastPt = null;
	for (var ii = 0; ii < cache.length; ii++) {
		if (cache[ii].cmd == "move") {
			if (!originPt) originPt = cache[ii];
			lastPt = cache[ii];
		}
	}
	if (!originPt) originPt = { x: 0, y: 0 };
	if (!lastPt) lastPt = originPt;

	// the origin counts as part of the extents, so a design that lies
	// entirely on one side of it gets 0 on the other side
	var extx1 = Math.max(Math.round(this.maxX), originPt.x) - originPt.x;
	var exty1 = Math.max(Math.round(this.maxY), originPt.y) - originPt.y;
	var extx2 = Math.min(Math.round(this.minX), originPt.x) - originPt.x;
	var exty2 = Math.min(Math.round(this.minY), originPt.y) - originPt.y;
	writeHeader("LA:" + name.substr(0, 16), 20, true);
	writeHeader("ST:" + pad(this.steps, 7), 11);
	writeHeader("CO:" + pad(this.colors.length, 3), 7);
	writeHeader("+X:" + pad(Math.round(extx1 / this.pixels_per_millimeter) * 10, 5), 9); // Math.round(this.getMetricWidth()*10), 9);
	writeHeader("-X:" + pad(Math.abs(Math.round(extx2 / this.pixels_per_millimeter)) * 10, 5), 9);
	writeHeader("+Y:" + pad(Math.round(exty1 / this.pixels_per_millimeter) * 10, 5), 9); //Math.round(this.getMetricHeight()*10), 9);
	writeHeader("-Y:" + pad(Math.abs(Math.round(exty2 / this.pixels_per_millimeter)) * 10, 5), 9);

	var needle_end_x = lastPt.x - originPt.x;
	var needle_end_y = lastPt.y - originPt.y;

	writeHeader("AX:" + pad(Math.round(needle_end_x / this.pixels_per_millimeter) * 10, 6), 10);
	writeHeader("AY:" + pad(Math.round(needle_end_y / this.pixels_per_millimeter) * 10, 6), 10);
	writeHeader("MX:", 10);
	writeHeader("MY:", 10);
	writeHeader("PD:", 10);

	// extented header would go here
	// "AU:%s\r" % author)
    // "CP:%s\r" % meta_copyright)
    // "TC:%s,%s,%s\r" % (thread.hex_color(), thread.description, thread.catalog_number))

	// end of header data
	expArr.push(0x1a);

    // Print remaining empty header
    for (var i=0; i<387; i++) {
        expArr.push(0x20);
    }

	origin = {}
	hasFirst = false;
	weJustChangedColors = false;
	var afterJump = false,   // the last record written was a jump
		pendingJump = null;  // consecutive jumps, merged into one

	// write a straight move as stitch or jump records, split into
	// pieces of at most 12.1 mm (DST's limit per record)
	function writeMove(from, to, jump) {
		var x0 = Math.round(from.x * scale) - origin.x,
			y0 = Math.round(from.y * scale) - origin.y,
			x1 = Math.round(to.x * scale) - origin.x,
			y1 = Math.round(to.y * scale) - origin.y,
			sum_x = 0,
			sum_y = 0,
			dmax = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)),
			dsteps = Math.abs(dmax / 121);

		if (dsteps <= 1) {
			encodeTajimaStitch((x1 - x0), (y1 - y0), jump);
			count_stitches++;
		} else {
			for (var j = 0; j < dsteps; j++) {
				if (j < dsteps - 1) {
					encodeTajimaStitch(
						Math.round((x1 - x0) / dsteps),
						Math.round((y1 - y0) / dsteps),
						jump
					);
					sum_x += (x1 - x0) / dsteps;
					sum_y += (y1 - y0) / dsteps;
				} else {
					encodeTajimaStitch(
						Math.round((x1 - x0) - sum_x),
						Math.round((y1 - y0) - sum_y),
						jump
					);
				}
				count_stitches++;
			}
		}
		afterJump = jump;
	}

	// a run of pen-up moves becomes one straight jump: machines
	// read several consecutive jump records as a trim, so the number
	// of records must not depend on how many moves made up the path
	function flushJump() {
		if (pendingJump) {
			writeMove(lastStitch, pendingJump, true);
			lastStitch = pendingJump;
			pendingJump = null;
		}
	}

    // cache was already fetched above for the header
    for (i=0; i < cache.length; i++) {

        if (cache[i].cmd == "color"  && !this.ignoreColors) {
			flushJump();
			expArr.push(0x00);
			expArr.push(0x00);
			expArr.push(0xC3);
			weJustChangedColors = true;
        } else if (cache[i].cmd == "trim" && hasFirst) {
			flushJump();
			// DST has no trim command: three consecutive jumps that end
			// where they started are read as one (same as pyembroidery)
			encodeTajimaStitch(2, 2, true);
			encodeTajimaStitch(-4, -4, true);
			encodeTajimaStitch(2, 2, true);
			afterJump = true;
        } else if (cache[i].cmd == "move") {
            stitch = cache[i];

            if (!hasFirst) { //  create a stitch at origin
                origin.x = Math.round(stitch.x * scale);
                origin.y = Math.round(stitch.y * scale);

                // start with a zero jump: some viewers drop a zero stitch
                // at the very start and with it the first real stitch
                encodeTajimaStitch(0, 0, true);
                if (stitch.penDown)
                    encodeTajimaStitch(0, 0, false);
                afterJump = !stitch.penDown;
                lastStitch = stitch;
                hasFirst = true;
            } else if (!stitch.penDown) {
                pendingJump = stitch;
            } else {
                flushJump();
                // needle down at the end of a jump before stitching on,
                // but not between jumps, which would sew them as stitches
                if (afterJump || weJustChangedColors) {
                  encodeTajimaStitch(0, 0, false);
                  weJustChangedColors = false;
                }
                writeMove(lastStitch, stitch, false);
                lastStitch = stitch;
            }
        }
    }
    flushJump();

	// end pattern
    expArr.push(0x00);
    expArr.push(0x00);
    expArr.push(0xF3);

	// convert
    expUintArr = new Uint8Array(expArr.length);
    for (i=0;i<expArr.length;i++) {
        expUintArr[i] = Math.round(expArr[i]);
    }
    return expUintArr;
};


TurtleShepherd.prototype.getStitchesAsArr = function () {
  stitches = [];
  lastX = 0; lastY = 0;
  hasFirst = false;
  color = this.defaultColor;
  for(i=0;i<this.cache.length;i++) {
    if (this.cache[i].cmd == "color") {
      color = this.cache[i].color;
    }
    if (this.cache[i].cmd == "move") {
        if (!hasFirst) {
          lastY = this.cache[i].y;
          lastX = this.cache[i].x;
          hasFirst = true;
        } else {
          stitches.push( [
            [lastX, lastY],
            [this.cache[i].x, this.cache[i].y ],
            color
          ]);
          lastY = this.cache[i].y;
          lastX = this.cache[i].x;
        }
    }
  }
  return stitches;
}

TurtleShepherd.prototype.debug_msg = function (st, clear) {
	o = "";
	if (!clear) {
		o = document.getElementById("debug").innerHTML;
	} else {
		o = "";
	}
	o = st + "<br />" + o;
	document.getElementById("debug").innerHTML = o;
};

TurtleShepherd.prototype.toDXF_r12 = function() {
  return this.dxfExport(false);
};

TurtleShepherd.prototype.toDXF_r14 = function() {
  return this.dxfExport(true);
};

// AutoCAD Color Index (ACI) palette as RGB, to pick the index closest
// to a thread color: R12/R14 DXF can't store RGB colors (group 420 came
// with AC1018). 1-9 are the standard colors, 10-249 are 24 hues at five
// brightness levels in full and half saturation, 250-255 are grays.
// 7 is drawn black or white depending on the background; it stands in
// for black here, which has no other index
TurtleShepherd.prototype.aciColors = (function () {
  var aci = [null,
        [255, 0, 0], [255, 255, 0], [0, 255, 0], [0, 255, 255],
        [0, 0, 255], [255, 0, 255], [0, 0, 0], [128, 128, 128],
        [192, 192, 192]],
      values = [255, 204, 153, 127, 76],
      i, h, v, s, sector, f, p, q, t;

  for (i = 10; i < 250; i++) {
    h = (Math.floor(i / 10) - 1) * 15 / 60;
    v = values[Math.floor((i % 10) / 2)];
    s = i % 2 ? 0.5 : 1;
    sector = Math.floor(h);
    f = h - sector;
    p = Math.round(v * (1 - s));
    q = Math.round(v * (1 - s * f));
    t = Math.round(v * (1 - s * (1 - f)));
    aci.push([
      [v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]
    ][sector]);
  }
  [51, 91, 132, 173, 214, 255].forEach(g => aci.push([g, g, g]));
  return aci;
})();

TurtleShepherd.prototype.nearestAci = function (color) {
  var best = 7, bestDist = Infinity, i, c, d;
  for (i = 1; i < this.aciColors.length; i++) {
    c = this.aciColors[i];
    d = (c[0] - color.r) * (c[0] - color.r) +
      (c[1] - color.g) * (c[1] - color.g) +
      (c[2] - color.b) * (c[2] - color.b);
    if (d < bestDist) {
      best = i;
      bestDist = d;
    }
  }
  return best;
};

// shared DXF writer. r12 is the classic AC1009 ASCII layout; r14
// (AC1014) adds the R13+ object model: subclass markers and handles
// in the tables and entities, a BLOCKS section and an OBJECTS section
// with the root and handle dictionaries. Entity handles run from
// 0x22, then come the two dictionary objects and the thread layers,
// $HANDSEED is the first free handle.
// Each thread color gets its own layer (THREAD_1, THREAD_2, ... in the
// order they're first stitched) colored with the nearest ACI color;
// lines are BYLAYER
TurtleShepherd.prototype.dxfExport = function(r14) {
  var dxfString = '',
      myself = this,
      i,
      stitch,
      lastStitch,
      color,
      nLines = 0,
      layers = [],
      entityHandle = 0x22;

  function isLine(stitch, lastStitch) {
    return lastStitch && stitch.penDown &&
      (stitch.x != lastStitch.x || stitch.y != lastStitch.y);
  }

  // answer the layer for a thread color, adding it on first use
  function layerFor(color) {
    var key = color.r + ',' + color.g + ',' + color.b,
        layer = layers.find(l => l.key == key);
    if (!layer) {
      layer = {
        key: key,
        name: 'THREAD_' + (layers.length + 1),
        aci: myself.nearestAci(color)
      };
      layers.push(layer);
    }
    return layer;
  }

  // count the lines and collect the layers first: the header needs
  // them, and in R14 $HANDSEED depends on how many handles they take
  color = this.defaultColor;
  for (i = 0; i < myself.cache.length; i++) {
    if (myself.cache[i].cmd == "color" && !myself.ignoreColors) {
      color = myself.cache[i].color;
    } else if (myself.cache[i].cmd == "move") {
      stitch = myself.cache[i];
      if (isLine(stitch, lastStitch)) {
        nLines++;
        layerFor(color);
      }
      lastStitch = stitch;
    }
  }
  var rootDict = 0x22 + nLines,
      handleDict = rootDict + 1,
      firstLayerHandle = handleDict + 1;

  function hex(n) {
    return n.toString(16).toUpperCase();
  }

  function dxfHead(maxX=1000,maxY=1000) {
		if (!r14) {
			dxfString += '  0\nSECTION\n  2\nHEADER\n  9\n$ACADVER\n  1\nAC1009\n  9\n$EXTMIN\n 10\n0.0\n 20\n0.0\n 30\n0.0\n  9\n$EXTMAX\n';
			dxfString += ' 10\n';
			dxfString += maxX.toFixed(1).toString();
			dxfString += '\n 20\n';
			dxfString += maxY.toFixed(1).toString();
			dxfString += '\n 30\n0.0\n  9\n$FILLMODE\n 70\n 0\n  9\n$SPLFRAME\n 70\n 1\n  0\nENDSEC\n';
			dxfString += '  0\nSECTION\n  2\nTABLES\n  0\nTABLE\n  2\nLAYER\n 70\n' + (1 + layers.length) + '\n';
			dxfString += '  0\nLAYER\n  2\n0\n 70\n     0\n 62\n     7\n  6\nCONTINUOUS\n';
			layers.forEach(layer => {
				dxfString += '  0\nLAYER\n  2\n' + layer.name + '\n 70\n     0\n 62\n' + layer.aci + '\n  6\nCONTINUOUS\n';
			});
			dxfString += '  0\nENDTAB\n  0\nENDSEC\n';
			dxfString += '  0\nSECTION\n  2\nENTITIES\n';
		} else {
			dxfString += '  0\nSECTION\n  2\nHEADER\n  9\n$ACADVER\n  1\nAC1014\n  9\n$EXTMIN\n 10\n0.0\n 20\n0.0\n 30\n0.0\n  9\n$EXTMAX\n';
			dxfString += ' 10\n';
			dxfString += maxX.toFixed(1).toString();
			dxfString += '\n 20\n';
			dxfString += maxY.toFixed(1).toString();
			dxfString += '\n 30\n0.0\n  9\n$INSUNITS\n 70\n4\n  9\n$MEASUREMENT\n 70\n1\n  9\n$FILLMODE\n 70\n0\n  9\n$SPLFRAME\n 70\n1\n';
			dxfString += '  9\n$HANDSEED\n  5\n' + hex(firstLayerHandle + layers.length) + '\n  0\nENDSEC\n';
			dxfString += '  0\nSECTION\n  2\nTABLES\n';
			dxfString += '  0\nTABLE\n  2\nLTYPE\n  5\n5\n330\n0\n100\nAcDbSymbolTable\n 70\n3\n';
			dxfString += '  0\nLTYPE\n  5\n14\n330\n5\n100\nAcDbSymbolTableRecord\n100\nAcDbLinetypeTableRecord\n  2\nBYBLOCK\n 70\n0\n  3\n\n 72\n65\n 73\n0\n 40\n0.0\n';
			dxfString += '  0\nLTYPE\n  5\n15\n330\n5\n100\nAcDbSymbolTableRecord\n100\nAcDbLinetypeTableRecord\n  2\nBYLAYER\n 70\n0\n  3\n\n 72\n65\n 73\n0\n  40\n0.0\n';
			dxfString += '  0\nLTYPE\n  5\n16\n330\n5\n100\nAcDbSymbolTableRecord\n100\nAcDbLinetypeTableRecord\n  2\nCONTINUOUS\n 70\n0\n  3\nSolid line\n 72\n65\n 73\n0\n 40\n0.0\n';
			dxfString += '  0\nENDTAB\n';
			dxfString += '  0\nTABLE\n  2\nLAYER\n  5\n2\n330\n0\n100\nAcDbSymbolTable\n 70\n' + (1 + layers.length) + '\n';
			dxfString += '  0\nLAYER\n  5\n10\n330\n2\n100\nAcDbSymbolTableRecord\n100\nAcDbLayerTableRecord\n  2\n0\n 70\n0\n 62\n7\n  6\nCONTINUOUS\n';
			layers.forEach((layer, n) => {
				dxfString += '  0\nLAYER\n  5\n' + hex(firstLayerHandle + n) + '\n330\n2\n100\nAcDbSymbolTableRecord\n100\nAcDbLayerTableRecord\n  2\n' + layer.name + '\n 70\n0\n 62\n' + layer.aci + '\n  6\nCONTINUOUS\n';
			});
			dxfString += '  0\nENDTAB\n';
			dxfString += '  0\nTABLE\n  2\nAPPID\n  5\n9\n330\n0\n100\nAcDbSymbolTable\n 70\n1\n';
			dxfString += '  0\nAPPID\n  5\n12\n330\n9\n100\nAcDbSymbolTableRecord\n100\nAcDbRegAppTableRecord\n  2\nACAD\n 70\n0\n';
			dxfString += '  0\nENDTAB\n';
			dxfString += '  0\nTABLE\n  2\nBLOCK_RECORD\n  5\n1\n330\n0\n100\nAcDbSymbolTable\n 70\n2\n';
			dxfString += '  0\nBLOCK_RECORD\n  5\n1F\n330\n1\n100\nAcDbSymbolTableRecord\n100\nAcDbBlockTableRecord\n  2\n*MODEL_SPACE\n';
			dxfString += '  0\nBLOCK_RECORD\n  5\n1B\n330\n1\n100\nAcDbSymbolTableRecord\n100\nAcDbBlockTableRecord\n  2\n*PAPER_SPACE\n';
			dxfString += '  0\nENDTAB\n  0\nENDSEC\n';
			dxfString += '  0\nSECTION\n  2\nBLOCKS\n';
			dxfString += '  0\nBLOCK\n  5\n20\n330\n1F\n100\nAcDbEntity\n  8\n0\n100\nAcDbBlockBegin\n  2\n*MODEL_SPACE\n 70\n0\n 10\n0.0\n 20\n0.0\n 30\n0.0\n  3\n*MODEL_SPACE\n';
			dxfString += '  0\nENDBLK\n  5\n21\n330\n1F\n100\nAcDbEntity\n  8\n0\n100\nAcDbBlockEnd\n';
			dxfString += '  0\nBLOCK\n  5\n1C\n330\n1B\n100\nAcDbEntity\n 67\n1\n  8\n0\n100\nAcDbBlockBegin\n  2\n*PAPER_SPACE\n 70\n0\n 10\n0.0\n 20\n0.0\n 30\n0.0\n  3\n*PAPER_SPACE\n';
			dxfString += '  0\nENDBLK\n  5\n1D\n330\n1B\n100\nAcDbEntity\n 67\n1\n  8\n0\n100\nAcDbBlockEnd\n';
			dxfString += '  0\nENDSEC\n';
			dxfString += '  0\nSECTION\n  2\nENTITIES\n';
		}
  }

  // lines take their color from their layer (BYLAYER)
  function dxfLine(start, end, layer) {
		if (r14)
			dxfString += '  0\nLINE\n  5\n' + hex(entityHandle++) + '\n330\n1F\n100\nAcDbEntity\n  8\n' + layer.name + '\n100\nAcDbLine\n';
		else
			dxfString += '  0\nLINE\n  8\n' + layer.name + '\n';
		dxfString += ' 10\n';
		dxfString += ((start.x - myself.minX)*0.2).toFixed(3).toString();
		dxfString += '\n 20\n';
		dxfString += ((start.y - myself.minY)*0.2).toFixed(3).toString();
		dxfString += '\n 30\n0.0\n 11\n';
		dxfString += ((end.x - myself.minX)*0.2).toFixed(3).toString();
		dxfString += '\n 21\n';
		dxfString += ((end.y - myself.minY)*0.2).toFixed(3).toString();
		dxfString += '\n 31\n0.0\n';
  }

  function dxfEnd() {
		if (r14) {
			dxfString += '  0\nENDSEC\n';
			dxfString += '  0\nSECTION\n  2\nOBJECTS\n';
			dxfString += '  0\nDICTIONARY\n  5\n' + hex(rootDict) + '\n330\n0\n100\nAcDbDictionary\n  3\nACDBHANDLEDICTIONARY\n350\n' + hex(handleDict) + '\n';
			dxfString += '  0\nACDBHANDLEDICTIONARY\n  5\n' + hex(handleDict) + '\n330\n' + hex(rootDict) + '\n100\nAcDbDictionary\n100\nAcDbHandleDictionary\n 90\n0\n 90\n0\n';
			dxfString += '  0\nENDSEC\n  0\nEOF\n';
		} else {
			dxfString += '  0\nENDSEC\n  0\nEOF\n';
		}
  }

  // same 0.2 px->mm scale as the line data, so $EXTMAX describes the
  // actual drawing bounds; the 1000 floor keeps a sane extent for
  // empty or tiny designs
  dxfHead((this.maxX-this.minX)*0.2 > 1000 ? (this.maxX-this.minX)*0.2 : 1000,(this.maxY-this.minY)*0.2 > 1000 ? (this.maxY-this.minY)*0.2 : 1000);
  color = this.defaultColor;
  lastStitch = null;
  for (i=0; i < this.cache.length; i++) {
    if (this.cache[i].cmd == "color" && !this.ignoreColors) {
      color = this.cache[i].color;
    } else if (this.cache[i].cmd == "move") {
      stitch = this.cache[i];
      if (isLine(stitch, lastStitch)) {
        dxfLine(lastStitch, stitch, layerFor(color));
      }
      lastStitch = stitch;
    }
  }
  dxfEnd();
  return dxfString;
};
