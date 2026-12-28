  // avisa quando o link colado não abre como imagem
  (function () {
    ['fPhotoUrl1', 'fPhotoUrl2'].forEach((id) => {
      const campo = document.getElementById(id), aviso = document.getElementById(id + 'Aviso');
      const testar = () => {
        const url = campo.value.trim();
        aviso.textContent = url ? 'Testando...' : '';
        if (!url) return;
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        img.onload = () => { if (campo.value.trim() === url) aviso.textContent = '✓ Imagem OK'; };
        img.onerror = () => { if (campo.value.trim() === url) aviso.textContent = '✗ Este link não abre como imagem. Copie o endereço da própria imagem.'; };
        img.src = url;
      };
      campo.addEventListener('change', testar);
      new MutationObserver(() => { if (!document.getElementById('alterFormModal').classList.contains('hidden')) testar(); })
        .observe(document.getElementById('alterFormModal'), { attributes: true });
    });
  })();
  
