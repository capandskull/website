
/* Static, dependency-free site. Existing hashbang links remain valid. */
(function () {
  'use strict';

  var routes = {
    '/': { view: 'home', title: 'Rutgers Senior Honor Society' },
    '/history': { view: 'history', title: 'History' },
    '/skulls': { view: 'skulls', title: 'Skulls' },
    '/hale': { view: 'hale', title: 'Richard M. Hale Memorial Scholarship' },
    '/apply': { view: 'apply', title: 'Class of 2028 Application' }
  };
  var main = document.getElementById('main');
  var menu = document.querySelector('.menu-toggle');
  var nav = document.getElementById('site-nav');
  var activeRoute = null;
  var navigation = 0;
  var dataCache = {};

  function readJSON(path) {
    if (!dataCache[path]) {
      dataCache[path] = fetch(path, { cache: 'no-cache' }).then(function (response) {
        if (!response.ok) throw new Error('Unable to load ' + path);
        return response.json();
      }).catch(function (error) {
        delete dataCache[path];
        throw error;
      });
    }
    return dataCache[path];
  }

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function closeMenu() {
    nav.classList.remove('is-open');
    menu.setAttribute('aria-expanded', 'false');
  }
  menu.addEventListener('click', function () {
    var opened = nav.classList.toggle('is-open');
    menu.setAttribute('aria-expanded', String(opened));
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      closeMenu();
      menu.focus();
    }
  });

  // In-page anchors scroll without replacing the current hashbang route.
  document.addEventListener('click', function (event) {
    var link = event.target.closest('a');
    if (!link) return;
    var href = link.getAttribute('href');
    if (href && href.charAt(0) === '#' && href.indexOf('#!') !== 0) {
      var target = document.getElementById(href.slice(1));
      if (target) {
        event.preventDefault();
        target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        if (target === main) main.focus({ preventScroll: true });
      }
    }
  });

  async function renderRoute() {
    var path = window.location.hash.replace(/^#!/, '') || '/';
    if (!routes[path]) {
      window.location.replace('#!/');
      return;
    }
    if (path === activeRoute) return;
    activeRoute = path;
    var ticket = ++navigation;
    var route = routes[path];
    document.body.dataset.page = route.view;
    closeMenu();
    document.title = 'Cap & Skull — ' + route.title;
    document.querySelectorAll('[data-route]').forEach(function (link) {
      if (link.dataset.route === route.view) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    main.setAttribute('aria-busy', 'true');
    try {
      var response = await fetch('js/views/' + route.view + '.html', { cache: 'no-cache' });
      if (!response.ok) throw new Error('Page unavailable');
      var html = await response.text();
      if (ticket !== navigation) return;
      // Only repository-owned templates enter this HTML boundary; data is textContent.
      main.innerHTML = html;
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (ticket > 1) main.focus({ preventScroll: true });
      if (route.view === 'history') await setupHistory(ticket);
      if (route.view === 'skulls') await setupSkulls(ticket);
      if (route.view === 'hale') setupScholarship();
    } catch (error) {
      if (ticket !== navigation) return;
      activeRoute = null;
      main.replaceChildren(element('p', 'page-shell error-message', 'This page could not be loaded. Please refresh to try again or contact ru.capandskull@gmail.com.'));
    } finally {
      if (ticket === navigation) main.removeAttribute('aria-busy');
    }
  }

  async function setupHistory(ticket) {
    var status = document.getElementById('history-status');
    try {
      var events = await readJSON('storage/history.json');
      if (ticket !== navigation) return;
      events = events.slice().sort(function(a,b){return a.year-b.year||(a.month||0)-(b.month||0)||(a.day||0)-(b.day||0)||a.order-b.order;});
      var track=document.getElementById('history-track'), slide=document.getElementById('history-slide');
      var previous=document.getElementById('history-prev'), next=document.getElementById('history-next');
      var selected=0, buttons=[];
      events.forEach(function(event,index){
        var button=element('button','timeline-stop');button.type='button';
        button.append(element('span','stop-date',event.displayDate||String(event.year)),element('span','stop-title',event.title));
        button.setAttribute('aria-label',(event.displayDate||event.year)+': '+event.title);
        button.setAttribute('aria-controls','history-slide');
        button.addEventListener('click',function(){if(!dragged)show(index,true);});
        track.append(button);buttons.push(button);
      });
      function show(index,center){
        selected=Math.max(0,Math.min(events.length-1,index));var event=events[selected];
        var article=element('article','history-feature'),copy=element('div','feature-copy');
        var date=element('time','feature-date',event.displayDate||String(event.year));date.dateTime=String(event.year);
        copy.append(date,element('h2','',event.title),element('p','',event.text));article.append(copy);
        slide.replaceChildren(article);
        buttons.forEach(function(button,i){button.setAttribute('aria-current',i===selected?'true':'false');});
        previous.disabled=selected===0;next.disabled=selected===events.length-1;
        if(center){var button=buttons[selected];track.scrollTo({left:button.offsetLeft-track.offsetLeft-track.clientWidth/2+button.clientWidth/2,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
      }
      previous.addEventListener('click',function(){show(selected-1,true);});next.addEventListener('click',function(){show(selected+1,true);});
      track.addEventListener('keydown',function(event){var i=buttons.indexOf(document.activeElement);if(i<0)return;var target=i;if(event.key==='ArrowRight')target=Math.min(i+1,buttons.length-1);else if(event.key==='ArrowLeft')target=Math.max(0,i-1);else if(event.key==='Home')target=0;else if(event.key==='End')target=buttons.length-1;else return;event.preventDefault();show(target,true);buttons[target].focus({preventScroll:true});});
      track.addEventListener('wheel',function(event){if(Math.abs(event.deltaY)<=Math.abs(event.deltaX))return;var movement=event.deltaY*(event.deltaMode===1?16:1);if((movement>0&&track.scrollLeft<track.scrollWidth-track.clientWidth-1)||(movement<0&&track.scrollLeft>1)){event.preventDefault();track.scrollLeft+=movement;}},{passive:false});
      var startX=0,startScroll=0,dragging=false,dragged=false;
      track.addEventListener('pointerdown',function(event){if(event.pointerType!=='mouse'||event.button!==0)return;startX=event.clientX;startScroll=track.scrollLeft;dragging=true;dragged=false;});
      track.addEventListener('pointermove',function(event){if(!dragging)return;var distance=event.clientX-startX;if(Math.abs(distance)>5){dragged=true;track.classList.add('is-dragging');track.setPointerCapture(event.pointerId);track.scrollLeft=startScroll-distance;}});
      track.addEventListener('pointerup',function(){dragging=false;track.classList.remove('is-dragging');setTimeout(function(){dragged=false;},0);});
      track.addEventListener('pointercancel',function(){dragging=false;dragged=false;track.classList.remove('is-dragging');});
      status.hidden=true;show(0,false);
    } catch(error){if(ticket===navigation)status.textContent='The archive could not be loaded. Please refresh to try again.';}
  }

  function lastName(name) {
    return name.trim().replace(/,?\s+(Jr\.?|Sr\.?|II|III|IV)$/i, '').split(/\s+/).pop();
  }

  async function setupSkulls(ticket) {
    var status = document.getElementById('skulls-status');
    try {
      var classes = await readJSON('storage/skulls.json');
      if (ticket !== navigation) return;
      classes = classes.slice().sort(function (a, b) { return b.year - a.year; }).map(function (year) {
        return { year: year.year, skulls: year.skulls.slice().sort(function (a, b) { return lastName(a.name).localeCompare(lastName(b.name)) || a.name.localeCompare(b.name); }) };
      });
      var directory = document.getElementById('skulls-directory');
      function draw() {
        var total = 0;
        var fragment = document.createDocumentFragment();
        classes.forEach(function (year) {
          var skulls = year.skulls;
          if (!skulls.length) return;
          total += skulls.length;
          var section = element('details', 'class-drawer');
          section.open = fragment.childElementCount === 0;
          section.id = 'class-' + year.year;
          var heading = element('summary', '', String(year.year));
          var list = element('ul', 'skull-list');
          skulls.forEach(function (skull) {
            var high = skull.high_skull === 1;
            var item = element('li', high ? 'high-skull' : '', skull.name + (high ? ' *' : ''));
            if (high) item.append(element('span', 'sr-only', ' (High Skull)'));
            list.append(item);
          });
          section.append(heading, list);
          fragment.append(section);
        });
        directory.replaceChildren(fragment);
        status.hidden = true;
      }
      draw();
    } catch (error) {
      if (ticket === navigation) status.textContent = 'The directory could not be loaded. Please refresh to try again.';
    }
  }

  function setupScholarship() {
    var deadline = new Date('2026-07-31T17:00:00-04:00');
    var closed = Date.now() >= deadline.getTime();
    document.getElementById('scholarship-status').hidden = !closed;
  }

  window.addEventListener('hashchange', renderRoute);
  renderRoute();
}());
