(function () {
  'use strict';

  const printButton = document.querySelector('[data-action="print"]');
  if (printButton) {
    printButton.hidden = false;
    printButton.addEventListener('click', () => window.print());
  }

  const year = document.querySelector('[data-year]');
  if (year) {
    year.textContent = String(new Date().getFullYear());
  }

  // "More" dropdown in the nav. Hovering shows it (CSS). Clicking pins it open until it's
  // clicked again, Escape is pressed, focus leaves it, or you click somewhere else.
  const menu = document.querySelector('[data-nav-menu]');
  const toggle = menu && menu.querySelector('.nav-menu__toggle');
  if (menu && toggle) {
    const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      menu.toggleAttribute('data-open', open);
    };
    // Stops hover from keeping the menu visible straight after the user has closed it
    const suppressHover = () => {
      if (menu.matches(':hover')) menu.setAttribute('data-suppress-hover', '');
    };

    toggle.addEventListener('click', () => {
      const open = !isOpen();
      setOpen(open);
      if (!open) suppressHover();
    });

    menu.addEventListener('mouseleave', () => menu.removeAttribute('data-suppress-hover'));

    document.addEventListener('click', (event) => {
      if (isOpen() && !menu.contains(event.target)) setOpen(false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (isOpen()) {
        setOpen(false);
        toggle.focus();
      }
      suppressHover();
    });

    menu.addEventListener('focusout', (event) => {
      if (isOpen() && event.relatedTarget && !menu.contains(event.relatedTarget)) {
        setOpen(false);
      }
    });
  }
})();
