(function(global) {
  'use strict';
  async function ensure(client, options = {}) {
    const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assurance.error) throw assurance.error;
    if (!options.forceChallenge && assurance.data.currentLevel === 'aal2') return;
    const result = await client.auth.mfa.listFactors();
    if (result.error) throw result.error;
    const factors = (result.data.totp || []).filter(factor => factor.status === 'verified');
    let enrollment;
    if (!factors.length) {
      // Fatores abandonados nunca foram confirmados; não remover fatores ativos.
      for (const factor of result.data.all || []) {
        if (factor.factor_type === 'totp' && factor.status === 'unverified') {
          const removed = await client.auth.mfa.unenroll({factorId: factor.id});
          if (removed.error) throw removed.error;
        }
      }
      const enrolled = await client.auth.mfa.enroll({factorType: 'totp', issuer: 'Normatic'});
      if (enrolled.error) throw enrolled.error;
      enrollment = enrolled.data;
    }
    const panel = document.createElement('section');
    panel.className = 'cloud-login cloud-mfa';
    panel.innerHTML = '<form class="cloud-login-card"><img class="cloud-login-logo" src="assets/normatic-logo.png" alt="Normatic"><span class="cloud-login-line" aria-hidden="true"></span><h1>Verificação em duas etapas</h1><p data-mfa-help></p><div data-mfa-setup></div><div data-mfa-factor-wrap><label for="cloud-factor">Aplicativo cadastrado</label><select id="cloud-factor"></select></div><div class="cloud-otp-timer" aria-hidden="true"><svg class="cloud-otp-clock" viewBox="0 0 44 44" width="44" height="44"><circle class="cloud-otp-clock-ring" cx="22" cy="22" r="19"/><circle class="cloud-otp-clock-pie" cx="22" cy="22" r="8.5" stroke-dasharray="53.407" stroke-dashoffset="0"/></svg><span class="cloud-otp-seconds" data-otp-seconds>30s</span></div><label for="cloud-otp-0" class="cloud-otp-label">Código de 6 dígitos</label><input id="cloud-code" name="code" type="hidden" value=""><div class="cloud-otp-grid" role="group" aria-label="Código de 6 dígitos"><input id="cloud-otp-0" class="cloud-otp-digit" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="1" aria-label="Dígito 1 de 6"><input id="cloud-otp-1" class="cloud-otp-digit" type="text" inputmode="numeric" maxlength="1" aria-label="Dígito 2 de 6"><input id="cloud-otp-2" class="cloud-otp-digit" type="text" inputmode="numeric" maxlength="1" aria-label="Dígito 3 de 6"><input id="cloud-otp-3" class="cloud-otp-digit" type="text" inputmode="numeric" maxlength="1" aria-label="Dígito 4 de 6"><input id="cloud-otp-4" class="cloud-otp-digit" type="text" inputmode="numeric" maxlength="1" aria-label="Dígito 5 de 6"><input id="cloud-otp-5" class="cloud-otp-digit" type="text" inputmode="numeric" maxlength="1" aria-label="Dígito 6 de 6"></div><p class="cloud-access-message" role="status" aria-live="polite"></p><button class="cloud-login-submit" type="submit">Verificar e entrar</button><button type="button" class="cloud-mfa-exit">Voltar ao login</button></form>';
    const select = panel.querySelector('select');
    const factorWrap = panel.querySelector('[data-mfa-factor-wrap]');
    const hiddenCode = panel.querySelector('#cloud-code');
    const digitInputs = Array.from(panel.querySelectorAll('.cloud-otp-digit'));
    const timerBox = panel.querySelector('.cloud-otp-timer');
    const pieCircle = panel.querySelector('.cloud-otp-clock-pie');
    const secondsEl = panel.querySelector('[data-otp-seconds]');
    const PIE_CIRCUMFERENCE = 2 * Math.PI * 8.5;

    function atualizarTimerTotp() {
      const elapsed = (Date.now() / 1000) % 30;
      const remaining = Math.max(0, 30 - elapsed);
      const sec = Math.max(1, Math.ceil(remaining));
      const frac = remaining / 30;
      if (pieCircle) pieCircle.setAttribute('stroke-dashoffset', String(-(1 - frac) * PIE_CIRCUMFERENCE));
      if (secondsEl) secondsEl.textContent = `${sec}s`;
      if (timerBox) {
        timerBox.classList.toggle('is-warning', sec <= 8 && sec > 5);
        timerBox.classList.toggle('is-urgent', sec <= 5);
      }
    }
    function sincronizarCodigoOculto() {
      hiddenCode.value = digitInputs.map(el => el.value).join('');
    }
    function limparDigitos(focarPrimeiro = false) {
      hiddenCode.value = '';
      digitInputs.forEach(el => { el.value = ''; });
      if (focarPrimeiro) digitInputs[0]?.focus();
    }
    function preencherDigitos(texto, inicio = 0) {
      const nums = String(texto || '').replace(/\D/g, '').slice(0, 6);
      if (!nums) return;
      if (nums.length >= 6) {
        digitInputs.forEach((el, idx) => { el.value = nums[idx] || ''; });
        sincronizarCodigoOculto();
        digitInputs[5]?.focus();
        return;
      }
      let pos = inicio;
      for (const ch of nums) {
        if (pos >= digitInputs.length) break;
        digitInputs[pos].value = ch;
        pos++;
      }
      sincronizarCodigoOculto();
      digitInputs[Math.min(pos, digitInputs.length - 1)]?.focus();
    }
    digitInputs.forEach((el, idx) => {
      el.addEventListener('input', () => {
        const limpo = el.value.replace(/\D/g, '');
        if (limpo.length > 1) {
          preencherDigitos(limpo, idx);
          return;
        }
        el.value = limpo;
        sincronizarCodigoOculto();
        if (limpo && idx < digitInputs.length - 1) digitInputs[idx + 1].focus();
      });
      el.addEventListener('keydown', ev => {
        if (ev.key === 'Backspace') {
          if (!el.value && idx > 0) {
            digitInputs[idx - 1].value = '';
            sincronizarCodigoOculto();
            digitInputs[idx - 1].focus();
            ev.preventDefault();
          }
        } else if (ev.key === 'ArrowLeft' && idx > 0) {
          digitInputs[idx - 1].focus();
          ev.preventDefault();
        } else if (ev.key === 'ArrowRight' && idx < digitInputs.length - 1) {
          digitInputs[idx + 1].focus();
          ev.preventDefault();
        }
      });
      el.addEventListener('paste', ev => {
        const colado = ev.clipboardData?.getData('text') || '';
        const nums = colado.replace(/\D/g, '');
        if (!nums) return;
        ev.preventDefault();
        preencherDigitos(nums, nums.length >= 6 ? 0 : idx);
      });
      el.addEventListener('focus', () => el.select?.());
    });

    panel.querySelector('[data-mfa-help]').textContent = enrollment
      ? 'No seu aplicativo autenticador, adicione uma conta pelo QR code ou pela chave abaixo. Depois, informe o código gerado para confirmar.'
      : 'Abra seu aplicativo autenticador e informe o código da sua conta Normatic.';
    if (enrollment) {
      const setup = panel.querySelector('[data-mfa-setup]');
      const image = document.createElement('img');
      image.alt = 'QR code para cadastrar o Normatic no aplicativo autenticador';
      const qr = enrollment.totp.qr_code;
      image.src = qr.startsWith('data:image/svg+xml') ? qr : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(qr);
      const label = document.createElement('p'); label.textContent = 'Chave para cadastro manual (não compartilhe):';
      const secret = document.createElement('code'); secret.textContent = enrollment.totp.secret;
      setup.append(image, label, secret);
      select.add(new Option('Novo autenticador', enrollment.id));
      if (factorWrap) factorWrap.hidden = true;
    } else {
      factors.forEach((factor, index) => select.add(new Option(factor.friendly_name || 'Autenticador ' + (index + 1), factor.id)));
      if (factorWrap) factorWrap.hidden = factors.length <= 1;
    }
    document.body.append(panel);
    atualizarTimerTotp();
    const timerTotp = global.setInterval?.(atualizarTimerTotp, 250);
    if (timerTotp && typeof timerTotp.unref === 'function') timerTotp.unref();
    digitInputs[0]?.focus();
    try {
      await new Promise((resolve, reject) => {
        let busy = false;
        const buttons = panel.querySelectorAll('button');
        const status = panel.querySelector('[role=status]');
        const form = panel.querySelector('form');
        form.addEventListener('submit', async event => {
          event.preventDefault(); if (busy) return;
          const digitVal = digitInputs.map(el => el.value).join('');
          const code = digitVal || String(hiddenCode.value || '').trim();
          if (!/^\d{6}$/.test(code)) { status.textContent = 'Informe os 6 dígitos do aplicativo.'; digitInputs.find(el => !el.value)?.focus(); return; }
          busy = true; buttons.forEach(button => button.disabled = true); status.textContent = 'Verificando…';
          try {
            const verified = await client.auth.mfa.challengeAndVerify({factorId: select.value, code});
            limparDigitos(false);
            if (verified.error) throw verified.error;
            const level = await client.auth.mfa.getAuthenticatorAssuranceLevel();
            if (level.error) throw level.error;
            if (level.data.currentLevel !== 'aal2') throw Error('Verificação não confirmada. Tente novamente.');
            resolve();
          } catch (error) {
            limparDigitos(true);
            status.textContent = error.code === 'mfa_verification_failed' ? 'Código inválido ou expirado. Confira o aplicativo e tente novamente.' : (error.message || 'Não foi possível verificar. Tente novamente.');
          } finally { busy = false; buttons.forEach(button => button.disabled = false); }
        });
        panel.querySelector('.cloud-mfa-exit').addEventListener('click', async () => {
          if (busy) return;
          busy = true; buttons.forEach(button => button.disabled = true);
          try {
            const signedOut = await client.auth.signOut({scope: 'local'});
            if (signedOut.error) throw signedOut.error;
            reject(Error('Entre novamente para continuar.'));
          } catch (error) { status.textContent = error.message; }
          finally { busy = false; buttons.forEach(button => button.disabled = false); }
        });
      });
    } finally {
      if (timerTotp) global.clearInterval?.(timerTotp);
      panel.remove(); // Remove também a chave e o QR code do DOM.
    }
  }
  global.NormaticMFA = {ensure};
})(globalThis);
