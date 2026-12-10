(function () {
	"use strict"
	window.addEventListener('DOMContentLoaded', formReady)
	window.addEventListener('pageshow', resetForm);

	// multi-slot booking state, max === 0 means disabled
	const multi = {
		max: 0,
		/** @type {{idx:number, d:string, label:string}[]} */
		sel: []
	}

	function formReady() {
		let gdpr = document.getElementById('appt_gdpr_id')
		if (gdpr !== null) {
			gdpr.addEventListener('change', gdprCheck)
			gdprCheck.apply(gdpr)
		}

		let f = document.getElementById("srgdev-ncfp_frm")
		f.addEventListener("submit", formSubmit)

		// chrome bfcache
		setTimeout(function () {
			f.autocomplete = "on"
		}, 1000)

		const pso = makePso(f.getAttribute("data-pps"))
		multi.max = pso[PPS_MULTI_MAX] > 0 ? pso[PPS_MULTI_MAX] : 0
		prefillFields(pso)
		makeDpu(pso)
		if (multi.max > 0) {
			makeMultiList()
		}
		document.getElementById("srgdev-ncfp_sel-dummy").addEventListener("click", selClick)
		document.getElementById("srgdev-ncfp_sel-dummy").addEventListener("keyup", function (evt) {
			if (isSpaceKey(evt)) {
				selClick(evt)
			}
		})

		setTimeout(function () {
			let b = document.getElementById("srgdev-ncfp_fbtn")
			let txt
			// translations are done on the backend (bug???)
			if (b.hasAttribute("data-tr-ses-to")) {
				txt = b.getAttribute('data-tr-ses-to')
			} else {
				// Back-up ????
				txt = 'Session Timeout. Reload.';
			}
			b.disabled = true;
			b.textContent = txt
		}, 900000)
	}

	function resetForm(evt) {
		if (evt.persisted) {
			let f = document.getElementById("srgdev-ncfp_frm")
			if (f) {
				f.reset()
			}
			document.getElementById("srgdev-ncfp_fbtn-spinner").style.display = "none"
			document.getElementById("srgdev-ncfp_fbtn").disabled = false
			if (multi.max > 0) {
				document.querySelectorAll('input[data-multi-slot]').forEach(elm => elm.remove())
				document.getElementById('srgdev-ncfp_sel-hidden').setAttribute('name', 'adatetime')
				multiClear()
			}
		}
	}

	function makePso(pps) {
		let pso = {}
		let ta = pps.split('.')
		for (let a, l = ta.length, i = 0; i < l; i++) {
			a = ta[i].split(':')
			pso[a[0]] = +a[1]
		}
		return pso
	}


	function prefillFields(pso) {

		const formInputs = document.getElementById('srgdev-ncfp-main-inputs')

		const urlParams = new URLSearchParams(
			(pso['prefillInputs'] & 1) > 0
				? window.location.search : ''
		);

		if (urlParams) {
			// iterate over every formInputs and check if there is a query parameter with the same name
			const prefilledType = pso['prefilledType']
			for (let elm of formInputs.children) {
				if (urlParams.has(elm.name)) {
					// set the input's value
					elm.value = urlParams.get(elm.name)

					if (prefilledType === 2) {
						// hide inputs
						elm.style.display = 'none'
						const label = document.querySelector(`label[for="${elm.id}"]`)
						if (label) {
							label.style.display = 'none'
						}
					} else if (prefilledType === 1) {
						// readonly / plain text
						elm.disabled = true

						// create a label containing the input value
						const valueLabel = document.createElement('label')
						valueLabel.textContent = elm.value
						valueLabel.style.display = 'block'
						valueLabel.style.fontWeight = 'bold'

						// append the label after the input
						formInputs.insertBefore(valueLabel, elm.nextSibling)

						// hide the field
						elm.style.display = 'none'
					}
				}
			}
		}
	}

	function gdprCheck() {
		let btn = document.getElementById("srgdev-ncfp_fbtn")
		if (this.checked) {
			if (btn.hasAttribute('shade')) btn.removeAttribute('shade')
		} else {
			if (!btn.hasAttribute('shade')) btn.setAttribute('shade', "1")
		}

		if (this.hasAttribute("err")) {
			this.removeAttribute("err")
		}
		if (this.hasAttribute("required")) {
			this.removeAttribute("required")
		}

	}

	function clearFormErr() {
		this.setCustomValidity('')
		if (this.getAttribute('err')) {
			this.removeAttribute('err')
			this.removeEventListener("focus", clearFormErr, false)
		} else {
			this.removeEventListener("input", clearFormErr, false)
		}
	}

	function formSubmit(e) {
		let lee = 0

		const translations = {}
		const trStr = document.getElementById("srgdev-ncfp_frm").getAttribute("data-translations")
		// trStr looks something like this "key1:translation1,key2:transaltion2,..."
		trStr.split(',').forEach(ps => {
			const pair = ps.split(":")
			translations[pair[0]] = pair[1]
		})

		let el = document.getElementById("srgdev-ncfp_fbtn")
		if (el.disabled === true) {
			e.preventDefault()
			e.stopPropagation()
			return false
		}
		el.disabled = true

		el = document.getElementById("srgdev-ncfp_sel-hidden")
		let sdx = el.selectedIndex
		let tzi
		if (sdx === -1 || el.value === "") {
			el = document.getElementById("srgdev-ncfp_sel-dummy")
			el.setAttribute('err', 'err');
			el.addEventListener("focus", clearFormErr, false)
			lee = 1
		} else {
			tzi = el.dataRef[sdx].tzi
		}
		const title = el.dataRef[sdx].t

		el = document.getElementById("srgdev-ncfp_talk_type")
		if (el !== null) {
			sdx = el.selectedIndex
			if (sdx !== 1 && sdx !== 2) {
				el.setAttribute('err', 'err');
				el.addEventListener("focus", clearFormErr, false)
				lee = 1
			}
		}

		el = document.getElementById("srgdev-ncfp_fname")
		if (el.value.length < 2) {
			el.setCustomValidity(translations['name_required']);
			el.addEventListener("input", clearFormErr, false)
			if (lee === 0) el.reportValidity()
			lee = 1
		}
		el = document.getElementById("srgdev-ncfp_femail")
		if (el.value.length < 5 || el.value.indexOf("@") === -1 || el.value.indexOf("@") > el.value.lastIndexOf(".")) {
			el.setCustomValidity(translations['email_required']);
			el.addEventListener("input", clearFormErr, false)
			if (lee === 0) el.reportValidity()
			lee = 1
		}
		// Phone field is optional
		// match [0-9], '.()-+,/' and ' ' (space) at least 9 digits
		el = document.getElementById("srgdev-ncfp_fphone")
		if (el !== null && (el.value === '' || el.value.length < 9 || /^[0-9 .()\-+,/]*$/.test(el.value) === false)) {
			el.setCustomValidity(translations['phone_required']);
			el.addEventListener("input", clearFormErr, false)
			if (lee === 0) el.reportValidity()
			lee = 1
		}

		//Check for custom inputs
		let elms = document.getElementById('srgdev-ncfp-main-inputs').children
		for (let i = 0, elm, l = elms.length; i < l; i++) {
			elm = elms[i]
			if (elm.hasAttribute('data-more')) {
				if (elm.tagName === 'INPUT' || elm.tagName === 'TEXTAREA') {
					let cv = elm.value.trim()
					if (elm.getAttribute('data-more') === 'r1' && cv === '') {
						elm.setCustomValidity(translations['required']);
						elm.addEventListener("input", clearFormErr, false)
						if (lee === 0) elm.reportValidity()
						lee = 1
					} else if (elm.hasAttribute('type') && elm.getAttribute('type') === 'number' && isNaN(cv)) {
						elm.setCustomValidity(translations['number_required']);
						elm.addEventListener("input", clearFormErr, false)
						if (lee === 0) elm.reportValidity()
						lee = 1
					}
				}
			}
		}

		el = document.getElementById('appt_gdpr_id')
		if (el !== null && el.checked === false) {
			el.setAttribute("err", "err")
			el.setAttribute("required", "1")
			lee = 1
		}

		if (lee !== 0) {
			e.preventDefault()
			e.stopPropagation()
			document.getElementById("srgdev-ncfp_fbtn").disabled = false
			return false
		}
		document.getElementById("srgdev-ncfp_fbtn-spinner").style.display = "inline-block"
		el = document.createElement("input")
		el.type = "hidden"
		el.name = "tzi"
		el.value = tzi
		this.appendChild(el)

		if (multi.max > 0 && multi.sel.length > 1) {
			// multi-slot booking: adatetime[] and title[]
			const hidden = document.getElementById("srgdev-ncfp_sel-hidden")
			hidden.removeAttribute('name')
			multi.sel.forEach(item => {
				const ref = hidden.dataRef[item.idx]
				el = document.createElement("input")
				el.type = "hidden"
				el.name = "adatetime[]"
				el.value = ref.d
				el.setAttribute('data-multi-slot', '')
				this.appendChild(el)

				el = document.createElement("input")
				el.type = "hidden"
				el.name = "title[]"
				el.value = ref.t || ''
				el.setAttribute('data-multi-slot', '')
				this.appendChild(el)
			})
		} else if (title) {
			el = document.createElement("input")
			el.type = "hidden"
			el.name = "title"
			el.value = title
			this.appendChild(el)
		}
	}

	function selClose(elm) {
		document.body.removeEventListener("keyup", selEscCloseListener)
		document.getElementById("srgdev-ncfp_frm").removeEventListener("focusin", focusTrapListener)
		if (elm === null) {
			elm = document.getElementById("srgdev-dpu_main-cont")
		}
		elm.removeAttribute("data-open")
	}

	function selEscCloseListener(evt) {
		if (evt.key === "Escape" || evt.key === "Esc" || evt.keyCode === 27) {
			selClose(null)
			e.preventDefault()
		}
	}

	function focusTrapListener(evt) {
		if (evt.target
			&& (evt.target.nodeName.toUpperCase() !== "DIV"
				&& evt.target.nodeName.toUpperCase() !== "SPAN"
				&& evt.target.id !== 'srgdev-dpu_tz-picker'
				&& evt.target.id !== 'srgdev-dpu_multi-done'
			)) {
			// (Re)set focus to first available
			document.getElementById("srgdev-dpu_main-date").firstAvailble.focus()
		}
	}


	function selClick(e) {
		let elm = document.getElementById("srgdev-dpu_main-cont")
		if (elm.getAttribute("data-open") === null) {
			elm.setAttribute("data-open", '')
			document.body.addEventListener("keyup", selEscCloseListener)
			const curActive = document.getElementById("srgdev-dpu_main-date").curActive
			if (curActive && curActive.indexOf('e') === -1) {
				document.getElementById("srgdev-dpu_dc" + curActive).focus()
			}

			// trap focus inside popup
			document.getElementById("srgdev-ncfp_frm").addEventListener("focusin", focusTrapListener)

		} else {
			selClose(elm)
		}
		e.preventDefault()
		return false
	}

	function dateKeyboard(evt) {
		if (isSpaceKey(evt) || isEnterKey(evt)) {
			// select first available time
			const timeCont = document.getElementById('srgdev-dpu_tc_wrap')
			if (timeCont) {
				timeCont.firstChild.focus()
			}
		}
	}

	function dateClickOrFocus(e) {

		let n = this.id.slice(13)
		let c = this.parentElement.curActive
		if (c === n) return
		// special case: initial programmatic click event
		if (!c) {
			c = n
		}

		const nbr = +(('' + n).replace("e", ''))
		// scroll dateCont into view when using keyboard
		const bfCont = document.getElementById("srgdev-dpu_bf-cont")
		const wantedDP = Math.floor(nbr / 5)
		if (wantedDP !== bfCont.curDP) {
			bfCont.curDP = wantedDP
			prevNextDPU(bfCont)
		}

		document.getElementById('srgdev-dpu_dc' + c)
			.removeAttribute('data-active');
		document.getElementById('srgdev-dpu_dc' + n).setAttribute('data-active', '')
		this.parentElement.curActive = n

		if (n.slice(-1) === 'e') n = 'e'
		// if (c.slice(-1) === 'e') c = 'e'

		const timeCont = document.getElementById("srgdev-dpu_main-time")
		if (!timeCont) {
			throw new Error("srgdev-dpu_main-time missing")
		}
		while (timeCont.firstChild) {
			timeCont.removeChild(timeCont.lastChild);
		}
		if (n !== 'e') {

			const timePage = timeCont.timePages[n]

			let elm = document.createElement('div')
			elm.className = "srgdev-dpu-tc-full-date"
			elm.appendChild(document.createTextNode(timePage.fullDate))

			timeCont.appendChild(elm)

			const tuClass = bfCont.tuClass

			const itemsCont = document.createElement('div')
			itemsCont.className = 'srgdev-dpu-tc-tu-wrap'
			itemsCont.id = "srgdev-dpu_tc_wrap"
			itemsCont.setAttribute('data-dm', timePage.dataDm)

			timePage.timeItems.forEach(item => {

				const elm = document.createElement("span")
				elm.className = tuClass
				elm.dpuClickID = item.dpuClickID
				if (multi.max > 0) {
					markMultiElm(elm, item.dpuClickID,
						item.dur ? item.dur.map(d => d.dpuClickID) : undefined)
				}

				if (item.dur) {
					// multiple durations (expandable/accordion)
					elm.itemData = item
					elm.appendChild(document.createTextNode(item.timeAt))
				} else {
					elm.timeAt = item.timeAt
					elm.appendChild(document.createTextNode(item.time))
					if (item.title !== "") {
						const elm1 = document.createElement("span")
						elm1.className = "srgdev-dpu-appt-title"
						elm1.appendChild(document.createTextNode(item.title))
						elm.appendChild(elm1)
					}
				}
				elm.setAttribute("tabindex", "0")
				itemsCont.appendChild(elm)
			})

			timeCont.appendChild(itemsCont)
		} else {
			// empty time cont
			const elm = document.createElement('div')
			elm.id = "srgdev-dpu_tce"
			elm.className = 'srgdev-dpu-time-cont'
			elm.appendChild(document.createTextNode(document.getElementById('srgdev-ncfp_sel-hidden').getAttribute("data-tr-not-available")))
			timeCont.appendChild(elm)
		}

		this.parentElement.parentElement.scrollLeft = 0

		e.stopPropagation()
	}


	function timeClick(e) {
		let t = e.target

		if (t.parentElement.dpuClickID !== undefined) {
			t = t.parentElement;
		}

		if (t.dpuClickID !== undefined) {

			if (t.itemData) {
				// multi duration item needs to be expanded

				const itemData = t.itemData
				console.log(itemData)

				t.dpuClickID = undefined
				t.itemData = undefined

				while (t.lastChild) {
					t.removeChild(t.lastChild);
				}
				t.className = 'srgdev-dpu-time-md-wrap'
				t.setAttribute('data-dm', t.parentElement.getAttribute('data-dm'))
				t.removeAttribute('tabindex')

				const timeAt = itemData.timeAt

				for (let i = -1, dur = itemData.dur, l = dur.length; i < l; i++) {

					const item = i === -1 ? itemData : dur[i]

					const elm = document.createElement("span")
					elm.className = 'srgdev-dpu-time-md-sub'
					elm.dpuClickID = item.dpuClickID
					if (multi.max > 0) {
						markMultiElm(elm, item.dpuClickID)
					}

					elm.timeAt = timeAt
					elm.appendChild(document.createTextNode(item.time))
					if (item.title !== "") {
						const elm1 = document.createElement("span")
						elm1.className = "srgdev-dpu-appt-title"
						elm1.appendChild(document.createTextNode(item.title))
						elm.appendChild(elm1)
					}

					elm.setAttribute("tabindex", "0")
					t.appendChild(elm)
				}

			} else if (multi.max > 0) {
				// multi-slot booking: toggle, keep the picker open
				multiToggle(t)
			} else {

				// single duration or already expanded
				const dummyElm = document.getElementById('srgdev-ncfp_sel-dummy')
				dummyElm.value = t.parentElement.getAttribute('data-dm') + ' - ' + t.timeAt;

				const refElm = document.getElementById('srgdev-ncfp_sel-hidden')
				const idx = t.dpuClickID
				const ref = refElm.dataRef[idx]

				refElm.selectedIndex = idx
				refElm.value = ref.d
				if (ref.t) {
					dummyElm.setAttribute('title', ref.t)
				} else {
					dummyElm.removeAttribute('title')
				}

				selClose(null)
			}
		}
	}

	function prevNextDPU(e) {
		let p
		// e.target===undefined when we do initial "scroll" @see makeDpu()
		if (e.target !== undefined) {
			p = e.target.parentElement
			if (e.target.id === "srgdev-dpu_bf-back") {
				if (p.curDP > 0) p.curDP--
			} else {
				if (p.curDP < p.maxDP) p.curDP++
				if (p.curDP === p.maxDP) {
					e.target.setAttribute('disabled', '')
				} else {
					e.target.removeAttribute('disabled')
				}
			}
		} else {
			p = e;
		}
		if (p.curDP === 0) {
			p.firstElementChild.setAttribute('disabled', '')
		} else {
			p.firstElementChild.removeAttribute('disabled')
		}

		if (p.curDP === p.maxDP) {
			p.lastElementChild.setAttribute('disabled', '')
		} else {
			p.lastElementChild.removeAttribute('disabled')
		}

		// TODO: find first not empty and select it ?

		document.getElementById("srgdev-dpu_main-date").style.left = "-" + (p.curDP * 5 * 4.6) + "em"

		document.getElementById("srgdev-dpu_main-cont").scrollLeft = 0
	}

	function addSwipe(cont, bfc) {
		cont.touchInfo = {x: 0, y: 0, id: -1}
		cont.bfNav = bfc
		cont.addEventListener("touchstart", swipeStart)
		cont.addEventListener("touchend", swipeEnd)

	}

	/** @param {TouchEvent} e */
	function swipeStart(e) {
		if (e.changedTouches !== undefined && e.changedTouches.length > 0) {
			const cc = e.changedTouches[0]
			const ti = this.touchInfo
			ti.x = cc.clientX
			ti.y = cc.clientY
			ti.id = cc.identifier
		}
	}

	/** @param {TouchEvent} e */
	function swipeEnd(e) {
		if (e.changedTouches !== undefined && e.changedTouches.length > 0) {
			const cc = e.changedTouches[0]
			const ti = this.touchInfo
			if (cc.identifier === ti.id) {
				const dx = (cc.clientX - ti.x) | 0
				const dy = (cc.clientY - ti.y) | 0
				let t = dx >> 31
				let dx_abc = ((dx + t) ^ t)
				t = dy >> 31
				if (dx_abc > ((dy + t) ^ t) && dx_abc > 50) {
					if (dx < 0) {
						// swipe left - push next
						this.bfNav.lastElementChild.click()
					} else {
						// swipe right - push prev
						this.bfNav.firstElementChild.click()
					}
				}
			}
			ti.id = -1
		}
	}

	/**
	 * @return {Promise<string[]>}
	 */
	async function getIanaTimeZones() {

		try {
			const zones = Intl.supportedValuesOf('timeZone').filter(zone => zone.indexOf('/') !== -1 && !zone.startsWith('Etc'));
			return Promise.resolve(zones)
		} catch (e) {
			console.error('Intl.supportedValuesOf failed/not available', e)
		}

		// support for Intl.supportedValuesOf is not so good I guess
		let zonesFile = document.getElementById('srgdev-ncfp_frm').getAttribute('data-zones')
		if (zonesFile) {
			return fetch(zonesFile)
				.then(res => {
					return res.json()
				})
				.then(json => {

					if (!json.zones || !(typeof json.zones === 'object' && !Array.isArray(json.zones))
					) {
						throw new Error("invalid zones data")
					}
					const zones = Object.keys(json.zones)
					if (zones.length === 0) {
						throw new Error("empty zones data")
					}
					return zones;
				})
				.catch(e => {
					console.error('fetch(zonesFile) failed:', e)
					return ['error: no_timezones_info']
				})
		}
	}

	function getTzName(lang, iana) {
		const d = new Date()
		const short = d.toLocaleDateString(lang, {timeZone: iana});
		const full = d.toLocaleDateString(lang, {timeZone: iana, timeZoneName: 'long'});

		// Trying to remove date from the string in a locale-agnostic way
		const shortIndex = full.indexOf(short);
		if (shortIndex >= 0) {
			const trimmed = full.substring(0, shortIndex) + full.substring(shortIndex + short.length);

			// by this time `trimmed` should be the timezone's name with some punctuation -
			// trim it from both sides
			return trimmed.replace(/^[\s,.\-:;]+|[\s,.\-:;]+$/g, '');

		} else {
			return iana;
		}
	}

	function makeTzPicker(pso, lang, currentTz) {

		const sel = document.createElement('select')
		sel.id = 'srgdev-dpu_tz-picker'

		sel.addEventListener('change', () => {

			if (sel.value === sel.currentTz) {
				return;
			}
			sel.currentTz = sel.value
			let selectedTz = undefined
			try {
				selectedTz = Intl.DateTimeFormat(lang, {timeZone: sel.value}).resolvedOptions().timeZone
			} catch (e) {
				console.error("tz selector: can not parse", sel.value, e)
				return
			}

			sel.nextSibling.textContent = getTzName(lang, selectedTz)
			makeDpu(pso, selectedTz)
		})

		if (!currentTz) {
			currentTz = Intl.DateTimeFormat(lang).resolvedOptions().timeZone
		}
		// stops un-needed reloads
		sel.currentTz = currentTz

		const focusListener = async () => {
			const ianaTzList = await getIanaTimeZones()
			ianaTzList.forEach(tz => {
				const opt = document.createElement('option')
				opt.textContent = tz
				sel.appendChild(opt)
			})
			sel.value = currentTz
			sel.removeEventListener('focus', focusListener)
		}
		sel.addEventListener('focus', focusListener)

		const title = document.createElement('div')
		title.className = 'srgdev-dpu-tz-name'
		title.innerText = getTzName(lang, currentTz)

		const label = document.createElement('label')
		label.className = 'srgdev-dpu-tz-picker-wrapper'
		label.appendChild(sel)
		label.appendChild(title)

		return label
	}

	const PPS_NWEEKS = "nbrWeeks";
	const PPS_EMPTY = "showEmpty";
	const PPS_FNED = "startFNED";
	const PPS_WEEKEND = "showWeekends";
	const PPS_TIME2 = "time2Cols";
	const PPS_END_TIME = "endTime";
	const PPS_MULTI_MAX = "multiBookMax";

	const getFormatters = function (lang, btz, hasIntl) {

		const mn = window.monthNames !== undefined
			? window.monthNames
			: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
		const dn = window.dayNames !== undefined
			? window.dayNames
			: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

		return {
			df: hasIntl
				? (new Intl.DateTimeFormat(lang,
					{month: "long", timeZone: btz})).format
				: function (d) {
					return mn[d.getMonth()]
				},
			wf: hasIntl
				? (new Intl.DateTimeFormat(lang,
					{weekday: "short", timeZone: btz})).format
				: function (d) {
					return dn[d.getDay()]
				},

			wft: hasIntl
				? new Intl.DateTimeFormat(lang,
					{weekday: "short", month: "long", day: "2-digit", timeZone: btz}).format
				: function (d) {
					return d.toDateString()
				},
			wff: hasIntl
				? new Intl.DateTimeFormat(lang,
					{weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: btz}).format
				: function (d) {
					return d.toLocaleDateString()
				}
		}
	}

	const makeDateCont = function (d, is_empty, min_days, ref, formatters) {
		let e1 = document.createElement("div")
		e1.id = "srgdev-dpu_dc" + ref.lcc + (is_empty ? "e" : "")
		e1.className = 'srgdev-dpu-date-cont' + (is_empty ? " srgdev-dpu-dc-empty" : "")

		let e2 = document.createElement('span')
		e2.className = d.getDay() !== 0 ? 'srgdev-dpu-date-wd' : 'srgdev-dpu-date-wd srgdev-dpu-date-wd-sunday';
		e2.appendChild(document.createTextNode(formatters.wf(d)))
		e1.appendChild(e2)

		e2 = document.createElement('span')
		e2.className = 'srgdev-dpu-date-dn'
		e2.appendChild(document.createTextNode(d.getDate()))
		e1.appendChild(e2)

		e2 = document.createElement('span')
		e2.className = 'srgdev-dpu-date-md'
		e2.appendChild(document.createTextNode(formatters.df(d)))
		e1.appendChild(e2)

		e1.addEventListener('click', dateClickOrFocus)
		if (!is_empty) {
			e1.setAttribute("tabindex", "0")
			e1.addEventListener('focus', dateClickOrFocus)
			e1.addEventListener('keyup', dateKeyboard)
		}

		if (ref.lcc === ref.rccN) {
			ref.rccN += 5
			ref.bfMaxDP++
			if (ref.lcc > min_days) ref.do_break = true
		}
		++ref.lcc
		return e1
	}


	function makeTimePages(lcTime, lcdBF, lcd, dta, pso, formatters) {

		const min_days = 7 * pso[PPS_NWEEKS]

		const ref = {
			lcc: 0,
			rccN: 5,
			do_break: false,
			bfMaxDP: 0
		}

		let d = new Date()
		let td = new Date()
		td.setSeconds(1)
		td.setMinutes(0)
		td.setHours(0)

		if (pso[PPS_EMPTY] === 1 && pso[PPS_FNED] === 0) {
			// Need to prepend empty days so the week start on Monday
			let ts = dta[0].rts
			d.setTime(ts)
			d.setSeconds(1)
			d.setMinutes(0)
			d.setHours(0)
			let fd = d.getDay()
			if (fd > 0 && fd < 6) {
				td.setTime(d.getTime() - 86400000 * (fd - 1))
			}
		}

		let an = -1
		let lastUD = -1
		let lastTs = -1

		const timePages = []
		const l = dta.length
		for (let ts, ti, ets, tts, te, dto, timePage, i = 0; i < l; i++) {
			dto = dta[i]
			ts = dto.rts
			if (ts === 0) break
			d.setTime(ts)

			let ud = ((d.getMonth() + 1) * 100) + d.getDate()

			if (lastUD !== ud) {

				// Show "empty" days ...
				tts = td.getTime()
				td.setTime(d.getTime())
				td.setSeconds(1)
				td.setMinutes(0)
				td.setHours(0)
				ets = td.getTime()

				if (pso[PPS_EMPTY] === 1) {
					while (tts < ets) {
						td.setTime(tts)

						// Deal with weekends
						if (pso[PPS_WEEKEND] === 0) {
							// only show weekdays
							ti = td.getDay()
						} else {
							// show all days
							ti = 1
						}

						if (ti !== 0 && ti !== 6) {
							lcd.appendChild(makeDateCont(td, true, min_days, ref, formatters))

							timePages.push({
								lccIdx: -1,
								dataDm: '',
								timeItems: [],
								fullDate: '',
							})

							if (ref.do_break) break
						}
						tts += 86400000;
					}
				}

				if (ref.do_break) {
					d = td
					break
				}

				td.setTime(tts + 86400000)

				te = makeDateCont(d, false, min_days, ref, formatters)
				if (an === -1) {
					an = ref.lcc - 1
					te.setAttribute('data-active', '')
					lcd.firstAvailble = te
				}
				lcd.appendChild(te)

				//
				timePage = {
					lccIdx: ref.lcc - 1,
					dataDm: formatters.wft(d),
					timeItems: [],
					fullDate: formatters.wff(d),
				}
				timePages.push(timePage)

				lastUD = ud
			}

			if (ts === lastTs && timePage.timeItems.length > 0) {
				// combine multiple durations that start at the same time
				const curTimeItem = timePage.timeItems[timePage.timeItems.length - 1]
				if (!curTimeItem.dur) {
					curTimeItem.dur = []
				}
				curTimeItem.dur.push({
					dpuClickID: i,
					time: dto.time,
					title: dto.t,
				})
				continue
			}

			timePage.timeItems.push({
				dpuClickID: i,
				timeAt: dto.timeAt,
				time: dto.time,
				title: dto.t,
				dur: undefined
			})

			lastTs = ts
		}

		// fill in empty space ?????
		// d.setSeconds(0)
		// d.setMinutes(0)
		// d.setHours(1)
		// d.setTime(d.getTime() + 86400000)

		lcTime.timePages = timePages
		lcdBF.maxDP = ref.bfMaxDP

		return an
	}

	function makeDpu(pso, selectedTz = undefined) {

		let s = document.getElementById('srgdev-ncfp_sel-hidden')
		if (s.getAttribute("data-state") !== '2') {
			console.log("data-state: ", s.getAttribute("data-state"))
			return
		}
		// There is a problem with js translations without Vue, so just get it from PHP for now
		const dpuTrHdr = s.getAttribute("data-hdr")
		const dpuTrBack = s.getAttribute("data-tr-back")
		const dpuTrNext = s.getAttribute("data-tr-next")

		const has_intl = window.Intl && typeof window.Intl === "object"
		const lang = document.documentElement.hasAttribute('data-locale')
			? [document.documentElement.getAttribute('data-locale').replaceAll('_', '-'), document.documentElement.lang]
			: [document.documentElement.lang]

		let btz = undefined
		const urlParams = new URLSearchParams(window.location.search);

		if (selectedTz !== undefined) {
			btz = selectedTz
		} else if (urlParams) {
			const tzParam = urlParams.get('tz');
			if (tzParam) {
				try {
					btz = Intl.DateTimeFormat(lang, {timeZone: tzParam}).resolvedOptions().timeZone
				} catch (e) {
					console.error("can not parse tz param:", e)
					btz = undefined
				}
			}
		}

		let dta = []
		let tzn = undefined
		if (has_intl) {
			try {
				tzn = Intl.DateTimeFormat(lang, {timeZone: btz}).resolvedOptions().timeZone
			} catch (e) {
				console.log("no Intl timeZone ", e)
			}
			if (typeof tzn !== "string") tzn = undefined
		}

		const tf = has_intl
			? (new Intl.DateTimeFormat(lang,
				{hour: "numeric", minute: "2-digit", timeZone: btz})).format
			: function (d) {
				return d.toLocaleTimeString()
			}

		for (let md = new Date(), tzo, tzi, t, tStr, atStr, sp, sp2, dur, dur_idx,
			     ts, endTime = pso[PPS_END_TIME],
			     ia = s.getAttribute("data-info").split(','),
			     l = ia.length, i = 0, ds; i < l; i++) {

			//TODO: remove 'U' from ds ????
			ds = ia[i]

			sp = ds.indexOf(":", 8);
			md.setTime(+ds.substr(1, sp - 1) * 1000)
			tzo = md.getTimezoneOffset()

			// t='U' in simple and external modes
			// t='T' in template mode
			t = ds.charAt(0)

			tStr = atStr = tf(md)

			ts = md.getTime()

			dur = null
			sp2 = sp + 1
			// sp must be the pos of the last used ':'
			sp = ds.indexOf(":", sp2)

			let _d
			let _t
			dur = undefined

			if (t === "T") {
				sp2 = ds.substring(sp2, sp) | 0
				md.setTime(ts + (sp2 * 1000))
			} else {
				sp2 = +ds.substring(sp2, sp) * 1000
				md.setTime(sp2)
			}

			tStr += ' - ' + tf(md)

			if (tzn !== undefined) {
				tzi = t + tzn
			} else {
				// fallback, needs to be done for every date because of daylight savings
				let ao = Math.abs(tzo)
				let h = Math.floor(ao / 60)
				let m = ao - h * 60
				// offset sign is reversed https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/getTimezoneOffset
				tzi = t + (tzo > 0 ? '-' : '+') + (h < 10 ? '0' + h : h) + (m < 10 ? '0' + m : m)
			}

			sp++
			sp2 = ds.indexOf(":", sp)

			dta.push({
				rts: ts,
				ets: md.getTime(),
				d: ds.substring(sp, sp2),
				t: ds.substring(sp2 + 2), // +2 is for ":_",
				dur: dur,
				tzi: tzi,
				time: tStr,
				timeAt: atStr
			})
		}

		dta.sort((a, b) => (a.rts > b.rts) ? 1 : -1)
		dta.push({rts: 0, d: "", t: "", tzi: "", time: ""}) //last option to finalize the loop

		// console.log('makeDpu, dta:', dta)
		s.dataRef = dta

		const bfElmId = 'srgdev-dpu_bf-cont'
		const mainDateElmId = 'srgdev-dpu_main-date'
		const mainTimeElmId = 'srgdev-dpu_main-time'

		let lcdBF, lcTime
		let lcd = document.getElementById(mainDateElmId)
		if (lcd !== null) {
			// time zone changed
			if (multi.max > 0) {
				multiClear()
			}
			while (lcd.firstChild) {
				lcd.removeChild(lcd.lastChild)
			}
			lcd.curActive = undefined
			lcTime = document.getElementById(mainTimeElmId)
			lcdBF = document.getElementById(bfElmId)
		} else {
			// first render
			const cont = document.createElement('div')
			cont.id = "srgdev-dpu_main-cont"
			cont.className = "srgdev-dpu-bkr-cls"

			lcd = document.createElement('div')
			lcd.id = "srgdev-dpu_main-header"
			lcd.appendChild(document.createTextNode(dpuTrHdr))
			cont.appendChild(lcd)

			lcdBF = document.createElement('div')
			lcdBF.maxDP = 0
			lcdBF.curDP = 0
			lcdBF.tuClass = ""
			lcdBF.id = bfElmId
			lcdBF.appendChild(document.createElement("span"))
			lcdBF.appendChild(document.createElement("span"))
			lcdBF.firstElementChild.id = "srgdev-dpu_bf-back"
			lcdBF.firstElementChild.appendChild(document.createTextNode(dpuTrBack))
			lcdBF.firstElementChild.addEventListener("click", prevNextDPU)
			lcdBF.firstElementChild.setAttribute('disabled', '')
			lcdBF.lastElementChild.id = "srgdev-dpu_bf-next"
			lcdBF.lastElementChild.appendChild(document.createTextNode(dpuTrNext))
			lcdBF.lastElementChild.addEventListener("click", prevNextDPU)
			// Time columns
			if (pso[PPS_TIME2] === 0 || pso[PPS_END_TIME] === 1) {
				lcdBF.tuClass = 'srgdev-dpu-time-unit' +
					(pso[PPS_END_TIME] === 1 ? "_tn" : "")
			} else {
				lcdBF.tuClass = 'srgdev-dpu-time-unit2'
			}
			cont.appendChild(lcdBF)

			lcd = document.createElement('div')
			lcd.id = mainDateElmId
			lcd.className = "srgdev-dpu-bkr-cls"
			lcd.style.left = "0em"
			addSwipe(lcd, lcdBF)
			cont.appendChild(lcd)

			lcTime = document.createElement('div')
			lcTime.id = mainTimeElmId
			cont.appendChild(lcTime)

			if (has_intl) {
				cont.appendChild(makeTzPicker(pso, lang, btz))
			}

			if (multi.max > 0) {
				cont.appendChild(makeMultiFooter(s))
			}

			// close button is added last because we want it last for keyboard focus
			const btn = document.createElement('div')
			btn.id = "srgdev-dpu_main-hdr-icon"
			btn.className = "icon-close"
			btn.addEventListener('click', function () {
				selClose(null)
			})
			btn.role = "button"
			btn.addEventListener('keyup', function (evt) {
				if (isSpaceKey(evt) || isEnterKey(evt)) {
					selClose(null)
				}
			})
			btn.setAttribute("tabindex", "0")
			cont.appendChild(btn)

			cont.addEventListener("click", timeClick)
			cont.addEventListener('keyup', function (evt) {
				if (isSpaceKey(evt) || isEnterKey(evt)) {
					timeClick(evt)
				}
			})
			document.getElementById('srgdev-ncfp_sel_cont').appendChild(cont)
		}

		const an = makeTimePages(
			lcTime, lcdBF, lcd,
			dta, pso, getFormatters(lang, btz, has_intl)
		)

		lcd.firstAvailble.click()
		lcd.curActive = an.toString()

		// let's make sure the correct date square is shown...
		// ... 5 is the number of available slots per pagination page
		let ti = Math.floor(an / 5)
		if (ti > 0) {
			lcdBF.curDP = ti
			prevNextDPU(lcdBF)
		}
	}

	// ---- multi-slot booking ----

	function multiTr(key, def) {
		const s = document.getElementById('srgdev-ncfp_sel-hidden')
		return s.hasAttribute(key) ? s.getAttribute(key) : def
	}

	/**
	 * @param {HTMLElement} elm
	 * @param {number} idx
	 * @param {number[]|undefined} subIdx - multiple durations (accordion) items
	 */
	function markMultiElm(elm, idx, subIdx = undefined) {
		let selected = multi.sel.some(item => item.idx === idx)
		if (!selected && subIdx !== undefined) {
			selected = multi.sel.some(item => subIdx.includes(item.idx))
		}
		if (selected) {
			elm.classList.add('srgdev-dpu-time-selected')
		} else {
			elm.classList.remove('srgdev-dpu-time-selected')
		}
		if (subIdx === undefined && elm.itemData === undefined) {
			elm.setAttribute('aria-pressed', selected ? 'true' : 'false')
		}
	}

	function multiRefreshMarks() {
		const timeCont = document.getElementById("srgdev-dpu_main-time")
		if (!timeCont) return
		timeCont.querySelectorAll('[tabindex]').forEach(elm => {
			if (elm.dpuClickID !== undefined) {
				markMultiElm(elm, elm.dpuClickID,
					elm.itemData && elm.itemData.dur ? elm.itemData.dur.map(d => d.dpuClickID) : undefined)
			}
		})
	}

	function multiToggle(t) {
		const hidden = document.getElementById('srgdev-ncfp_sel-hidden')
		const idx = t.dpuClickID
		const ref = hidden.dataRef[idx]

		const pos = multi.sel.findIndex(item => item.idx === idx)
		if (pos !== -1) {
			multi.sel.splice(pos, 1)
		} else {
			// selecting an overlapping time slot (ex: another duration at the same time) replaces the old selection
			multi.sel = multi.sel.filter(item => {
				const sRef = hidden.dataRef[item.idx]
				return !(ref.rts < sRef.ets && sRef.rts < ref.ets)
			})
			if (multi.sel.length >= multi.max) {
				multiInfo(multiTr('data-tr-max', 'Maximum number of appointments reached'))
				return
			}
			const dm = t.parentElement.getAttribute('data-dm') || ''
			multi.sel.push({
				idx: idx,
				d: ref.d,
				label: dm + ', ' + ref.time + (ref.t ? ' (' + ref.t + ')' : '')
			})
			multi.sel.sort((a, b) => hidden.dataRef[a.idx].rts - hidden.dataRef[b.idx].rts)
		}
		multiInfo('')
		multiRefreshMarks()
		multiUpdate()
	}

	function multiClear() {
		multi.sel = []
		multiRefreshMarks()
		multiUpdate()
	}

	function multiInfo(txt) {
		const elm = document.getElementById('srgdev-dpu_multi-info')
		if (elm) {
			elm.textContent = txt
		}
	}

	function multiUpdate() {
		const hidden = document.getElementById('srgdev-ncfp_sel-hidden')
		const dummy = document.getElementById('srgdev-ncfp_sel-dummy')
		const n = multi.sel.length

		// the first selection is used by the regular single slot logic (validation, tzi, ...)
		if (n === 0) {
			hidden.value = ''
			hidden.selectedIndex = -1
			dummy.value = ''
			dummy.removeAttribute('title')
		} else {
			const first = multi.sel[0]
			hidden.value = first.d
			hidden.selectedIndex = first.idx
			dummy.value = n === 1
				? first.label
				: multiTr('data-tr-selected', 'Selected') + ': ' + n
			dummy.removeAttribute('err')
		}

		const counter = document.getElementById('srgdev-dpu_multi-count')
		if (counter) {
			counter.textContent = multiTr('data-tr-selected', 'Selected') + ': ' + n + ' / ' + multi.max
		}

		const list = document.getElementById('srgdev-ncfp_sel-list')
		if (list) {
			while (list.firstChild) {
				list.removeChild(list.lastChild)
			}
			multi.sel.forEach(item => {
				const li = document.createElement('li')
				li.appendChild(document.createTextNode(item.label))
				const btn = document.createElement('button')
				btn.type = 'button'
				btn.className = 'srgdev-ncfp-sel-list-rm'
				btn.setAttribute('aria-label', multiTr('data-tr-remove', 'Remove') + ': ' + item.label)
				btn.title = multiTr('data-tr-remove', 'Remove')
				btn.appendChild(document.createTextNode('×'))
				btn.addEventListener('click', function (evt) {
					evt.preventDefault()
					multi.sel = multi.sel.filter(s => s.idx !== item.idx)
					multiInfo('')
					multiRefreshMarks()
					multiUpdate()
				})
				li.appendChild(btn)
				list.appendChild(li)
			})
		}
	}

	function makeMultiList() {
		const list = document.createElement('ul')
		list.id = 'srgdev-ncfp_sel-list'
		list.className = 'srgdev-ncfp-sel-list'
		const selCont = document.getElementById('srgdev-ncfp_sel_cont')
		selCont.parentElement.insertBefore(list, selCont.nextSibling)
		multiUpdate()
	}

	/**
	 * @param {HTMLElement} s - hidden input (translations)
	 */
	function makeMultiFooter(s) {
		const footer = document.createElement('div')
		footer.id = 'srgdev-dpu_multi-footer'

		const info = document.createElement('span')
		info.id = 'srgdev-dpu_multi-info'
		info.setAttribute('aria-live', 'polite')
		footer.appendChild(info)

		const counter = document.createElement('span')
		counter.id = 'srgdev-dpu_multi-count'
		counter.setAttribute('aria-live', 'polite')
		footer.appendChild(counter)

		const done = document.createElement('button')
		done.type = 'button'
		done.id = 'srgdev-dpu_multi-done'
		done.className = 'primary'
		done.appendChild(document.createTextNode(multiTr('data-tr-done', 'Done')))
		done.addEventListener('click', function (evt) {
			evt.preventDefault()
			evt.stopPropagation()
			selClose(null)
		})
		footer.appendChild(done)
		return footer
	}

	/**
	 * @param {KeyboardEvent} evt
	 * @return {boolean}
	 */
	function isSpaceKey(evt) {
		return evt.key === " " || evt.code === "Space" || evt.keyCode === 32
	}

	/**
	 * @param {KeyboardEvent} evt
	 * @return {boolean}
	 */
	function isEnterKey(evt) {
		return evt.key === "Enter" || evt.code === "Enter" || evt.keyCode === 13
	}

})()
