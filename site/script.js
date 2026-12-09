(function () {
  'use strict';

  var site = window.ATEENDI_SITE || {};
  var downloads = window.ATEENDI_DOWNLOADS || {};

  function formatarTamanho(bytes) {
    if (!bytes || typeof bytes !== 'number') return '';
    var mb = bytes / (1024 * 1024);
    return mb.toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }) + ' MB';
  }

  function preencherTextos() {
    document.querySelectorAll('[data-version]').forEach(function (el) {
      el.textContent = site.versaoCurta || site.versao || el.textContent;
    });

    var ano = new Date().getFullYear();
    document.querySelectorAll('[data-year]').forEach(function (el) {
      el.textContent = String(ano);
    });

    if (site.contato) {
      document.querySelectorAll('[data-contact]').forEach(function (el) {
        el.href = site.contato;
        el.hidden = false;
      });
    }

    if (site.repositorio) {
      var repo = site.repositorio
        .replace(/\.git$/, '')
        .replace(/^git@github\.com:/, 'https://github.com/');
      document.querySelectorAll('[data-repo]').forEach(function (el) {
        el.href = repo;
      });
    }

    var precos = site.precos || {};
    document.querySelectorAll('[data-price]').forEach(function (el) {
      var preco = precos[el.getAttribute('data-price')];
      if (preco) {
        el.textContent = preco;
        el.classList.remove('plan__price--consulta');
      } else {
        el.textContent = 'Sob consulta';
        el.classList.add('plan__price--consulta');
      }
    });

    document.querySelectorAll('[data-download]').forEach(function (el) {
      var chave = el.getAttribute('data-download');
      var item = downloads[chave];
      if (!item) return;

      if (item.arquivo) el.href = item.arquivo;

      var tamanho = document.querySelector(
        '[data-meta="' + chave + '.size"]'
      );
      if (tamanho) tamanho.textContent = formatarTamanho(item.tamanho) || '—';

      var versao = document.querySelector(
        '[data-meta="' + chave + '.version"]'
      );
      if (versao) versao.textContent = site.versaoCurta || site.versao || '';
    });
  }

  function menu() {
    var botao = document.querySelector('.nav__toggle');
    var links = document.getElementById('menu');
    if (!botao || !links) return;

    function fechar() {
      botao.setAttribute('aria-expanded', 'false');
      botao.setAttribute('aria-label', 'Abrir menu');
      links.classList.remove('is-open');
    }

    botao.addEventListener('click', function () {
      var aberto = botao.getAttribute('aria-expanded') === 'true';
      botao.setAttribute('aria-expanded', aberto ? 'false' : 'true');
      botao.setAttribute('aria-label', aberto ? 'Abrir menu' : 'Fechar menu');
      links.classList.toggle('is-open', !aberto);
    });

    links.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', fechar);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') fechar();
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 920) fechar();
    });
  }

  function revelar() {
    var alvos = document.querySelectorAll('.reveal');
    var reduzir = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (reduzir || !('IntersectionObserver' in window)) {
      alvos.forEach(function (el) {
        el.classList.add('is-in');
      });
      return;
    }

    var observador = new IntersectionObserver(
      function (entradas) {
        entradas.forEach(function (entrada) {
          if (!entrada.isIntersecting) return;
          entrada.target.classList.add('is-in');
          observador.unobserve(entrada.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );

    alvos.forEach(function (el) {
      observador.observe(el);
    });
  }

  function inclinarHero() {
    var visual = document.querySelector('.hero__visual');
    var janela = visual && visual.querySelector('.window--hero');
    if (!janela) return;

    var fino = window.matchMedia('(pointer: fine)').matches;
    var reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fino || reduzir || window.innerWidth <= 1040) return;

    visual.addEventListener('pointermove', function (event) {
      var caixa = visual.getBoundingClientRect();
      var x = (event.clientX - caixa.left) / caixa.width - 0.5;
      var y = (event.clientY - caixa.top) / caixa.height - 0.5;
      janela.style.transform =
        'perspective(1600px) rotateY(' +
        (-6 + x * 3).toFixed(2) +
        'deg) rotateX(' +
        (2 - y * 2).toFixed(2) +
        'deg)';
    });

    visual.addEventListener('pointerleave', function () {
      janela.style.transform = '';
    });
  }

  function destacarSecao() {
    var links = Array.prototype.slice.call(
      document.querySelectorAll('.nav__links a[href^="#"]')
    );
    if (!links.length || !('IntersectionObserver' in window)) return;

    var mapa = {};
    links.forEach(function (link) {
      var id = link.getAttribute('href').slice(1);
      var secao = document.getElementById(id);
      if (secao) mapa[id] = link;
    });

    var visiveis = {};
    var observador = new IntersectionObserver(
      function (entradas) {
        entradas.forEach(function (entrada) {
          visiveis[entrada.target.id] = entrada.isIntersecting;
        });
        links.forEach(function (l) {
          l.style.color = '';
        });
        Object.keys(mapa).forEach(function (id) {
          if (visiveis[id]) mapa[id].style.color = '#f3f4f6';
        });
      },
      { rootMargin: '-45% 0px -50% 0px' }
    );

    Object.keys(mapa).forEach(function (id) {
      observador.observe(document.getElementById(id));
    });
  }

  preencherTextos();
  menu();
  revelar();
  inclinarHero();
  destacarSecao();
})();
