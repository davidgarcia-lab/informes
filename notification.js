(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const field = name => byId('notice-' + name);
  const form = byId('notification-form');
  const panel = byId('notification-panel');
  const preview = field('document');
  const pages = byId('print-pages');
  const baseTitle = document.title;
  const signatureInput = field('signature');
  const signatureStatus = field('signature-status');
  let signature = '';
  let signatureRequest = 0;
  const annexes = [
    {input: field('letter-photo'), title: 'Anexo 1', description: 'Cargo de recepción de la carta firmada.'},
    {input: field('voucher-photo'), title: 'Anexo 2', description: 'Comprobante de depósito de la devolución.'},
    {input: field('extra-photos')}
  ];
  const currency = new Intl.NumberFormat('es-PE', {style: 'currency', currency: 'PEN'});
  const hasDeposit = () => field('case').value === 'deposit';
  const hasDifficulty = () => field('difficulty').value === 'yes';
  const hasRefusal = () => field('delivery').value !== 'signed';
  const hasNoRecipient = () => ['family-not-found', 'lived-alone'].includes(field('delivery').value);

  function activeAnnexes() {
    const [letter, voucher, extra] = annexes;
    const active = [];
    if (!hasRefusal() || letter.images?.length) {
      active.push({
        ...letter,
        description: hasRefusal() ? 'Acta o constancia de la diligencia.' : letter.description
      });
    }
    if (hasDeposit()) active.push(voucher);
    if (hasRefusal()) {
      (extra.images || []).forEach((image, index) => active.push({
        title: 'Anexo ' + (index + 3),
        description: 'Fotografía de la diligencia.',
        images: [image]
      }));
    }
    return active;
  }
  const value = (name, placeholder) => field(name).value.trim() || '[' + placeholder + ']';
  const date = (name, placeholder) => value(name, placeholder).replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1');

  field('promoter').replaceChildren(...Array.from(byId('promoter').options, option => option.cloneNode(true)));

  const reportButtons = Array.from(document.querySelectorAll('.report-switch button[aria-controls]'));
  for (const button of reportButtons) {
    button.addEventListener('click', () => {
      for (const option of reportButtons) {
        byId(option.getAttribute('aria-controls')).hidden = option !== button;
        option.setAttribute('aria-pressed', String(option === button));
      }
      pages.replaceChildren();
    });
  }

  function render() {
    const deceased = value('deceased', 'NOMBRE DE LA PERSONA FALLECIDA');
    const deceasedDni = value('deceased-dni', 'DNI DE LA PERSONA FALLECIDA');
    const recipient = value('recipient', 'NOMBRE DE QUIEN RECIBIÓ');
    const recipientDni = value('recipient-dni', 'DNI DE QUIEN RECIBIÓ');
    const relationship = field('relationship').value;
    const relationshipText = relationship === 'Sin parentesco'
      ? 'sin parentesco con el exusuario fallecido'
      : `${relationship.toLocaleLowerCase('es-PE') || '[PARENTESCO]'} del exusuario fallecido`;
    const letter = value('letter', 'NÚMERO DE CARTA');
    const noticeDate = date('date', 'FECHA DE NOTIFICACIÓN');
    preview.replaceChildren();

    function paragraph(content, className = '') {
      const p = document.createElement('p');
      p.className = className;
      p.textContent = content;
      preview.append(p);
      return p;
    }

    const fileNumber = field('file-number').value.trim();
    window.P65ReportFormat.header(preview, {
      number: value('number', 'NÚMERO DE INFORME'),
      reference: fileNumber ? 'Expediente ' + fileNumber : 'Carta N.° ' + letter,
      subject: `INFORME DE NOTIFICACIÓN POR COBRO INDEBIDO DE SUBVENCIÓN ECONÓMICA – EXUSUARIO FALLECIDO ${deceased.toLocaleUpperCase('es-PE')}, DNI N.° ${deceasedDni}`,
      date: date('report-date', 'FECHA DEL INFORME')
    });
    const refusedLetter = field('delivery').value === 'refused-letter';
    const action = refusedLetter || hasNoRecipient() ? 'la diligencia para entregar' : 'la notificación';
    paragraph(`Me dirijo a usted para saludarlo cordialmente e informar sobre ${action} de la Carta N.° ${letter}, relacionada con el cobro indebido de la subvención económica del Programa Pensión 65, correspondiente al exusuario fallecido ${deceased}, identificado con DNI ${deceasedDni}.`);
    const person = `Sr./Sra. ${recipient}, identificado(a) con DNI ${recipientDni}, ${relationshipText}`;
    if (field('delivery').value === 'family-not-found') {
      paragraph(`Con fecha ${noticeDate}, se realizó la diligencia de notificación de la citada carta; sin embargo, no fue posible efectuar su entrega debido a que no se logró ubicar a los familiares del exusuario fallecido. Ante esta situación, se realizaron las siguientes acciones:\n${value('actions', 'ACCIONES REALIZADAS')}`, 'report-facts');
    } else if (field('delivery').value === 'lived-alone') {
      paragraph(`Con fecha ${noticeDate}, se realizó la diligencia de notificación de la citada carta; sin embargo, se constató que el exusuario fallecido vivía solo y no se logró ubicar a una persona a quien efectuar la entrega del documento. Ante esta situación, se realizaron las siguientes acciones:\n${value('actions', 'ACCIONES REALIZADAS')}`, 'report-facts');
    } else if (refusedLetter) {
      paragraph(`Con fecha ${noticeDate}, se intentó entregar la citada carta al ${person}, quien se negó a recibirla.`);
    } else {
      const result = hasRefusal() ? 'recibió el documento y se negó a firmar el cargo de recepción' : 'recibió el documento y firmó el cargo de recepción';
      paragraph(`Con fecha ${noticeDate}, se notificó la citada carta al ${person}, quien ${result}.`);
    }

    if (hasDeposit()) {
      const amount = field('amount');
      const formatted = amount.value && amount.validity.valid ? currency.format(amount.valueAsNumber) : 'S/ [MONTO DEL DEPÓSITO]';
      paragraph(`Posteriormente, ${refusedLetter ? 'la persona a quien se intentó entregar la carta' : 'la persona notificada'} presentó el comprobante de depósito por ${formatted}, efectuado el ${date('deposit-date', 'FECHA DEL DEPÓSITO')}, correspondiente a la devolución del monto cobrado indebidamente.`);
    }

    if (!hasNoRecipient() && hasDifficulty()) {
      const introduction = refusedLetter
        ? 'Al respecto, se informa sobre las dificultades encontradas durante la diligencia: '
        : 'Durante la diligencia se presentó la siguiente dificultad: ';
      paragraph(introduction + value('details', 'DESCRIPCIÓN DE LA DIFICULTAD'), 'report-facts');
    } else if (!hasNoRecipient() && field('difficulty').value === 'no') {
      paragraph(hasRefusal() ? 'Durante la diligencia no se presentaron otras dificultades.' : 'Durante la diligencia no se presentaron dificultades.');
    }

    const includedAnnexes = activeAnnexes();
    if (includedAnnexes.length) paragraph('Se adjuntan los documentos de sustento:');
    const annexList = document.createElement('ul');
    annexList.className = 'report-annex-list';
    annexList.setAttribute('role', 'list');
    for (const {title, description} of includedAnnexes) {
      const item = document.createElement('li');
      // The PDF exporter reads text nodes, so the bullet must be part of the DOM.
      const bullet = document.createElement('span');
      bullet.className = 'report-annex-bullet';
      bullet.setAttribute('aria-hidden', 'true');
      bullet.textContent = '•';
      const label = document.createElement('strong');
      label.textContent = title + ':';
      item.append(bullet, label, ' ' + description);
      annexList.append(item);
    }
    if (includedAnnexes.length) preview.append(annexList);
    paragraph('Es todo cuanto informo para su conocimiento y fines pertinentes.');
    window.P65ReportFormat.signoff(preview, value('promoter', 'NOMBRE DEL PROMOTOR'), signature);

    for (const {images, title, description} of includedAnnexes) {
      const image = images?.[0];
      if (!image) continue;
      const section = document.createElement('section');
      section.className = 'report-annex report-annex-full';
      const label = document.createElement('h3');
      label.textContent = title + ' · ' + description;
      const figure = document.createElement('figure');
      image.alt = description;
      figure.append(image);
      section.append(label, figure);
      preview.append(section);
    }
  }

  function update() {
    const noRecipient = hasNoRecipient();
    field('difficulty-section').hidden = field('difficulty-section').disabled = noRecipient;
    field('actions-field').hidden = field('actions').disabled = !noRecipient;
    for (const name of ['recipient', 'recipient-dni', 'relationship']) {
      const control = field(name);
      control.closest('.field').hidden = control.disabled = noRecipient;
    }
    const depositOption = field('case').querySelector('option[value="deposit"]');
    depositOption.disabled = noRecipient;
    if (noRecipient) field('case').value = 'notice';
    field('case').options[0].textContent = noRecipient ? 'Diligencia sin entrega' : 'Solo notificación';
    const dateLabel = form.querySelector('label[for="notice-date"]');
    dateLabel.firstChild.data = noRecipient ? 'Fecha de la diligencia ' : 'Fecha de notificación ';
    const letter = annexes[0];
    if (letter.input.required === hasRefusal()) {
      letter.input.value = '';
      letter.input.setCustomValidity('');
      letter.images = [];
    }
    letter.input.required = !hasRefusal();
    form.querySelector('label[for="notice-letter-photo"]').textContent = hasRefusal()
      ? 'Anexo 1 · Acta o constancia de la diligencia (opcional)'
      : 'Anexo 1 · Carta firmada por quien recibió *';
    field('extra-field').hidden = field('extra-photos').disabled = !hasRefusal();
    signatureInput.disabled = !field('promoter').value;
    signatureInput.setCustomValidity(signature ? '' : 'Cargue la firma del promotor seleccionado.');
    field('signature-preview-wrap').hidden = !signature;
    if (signature) field('signature-preview').src = signature;
    else field('signature-preview').removeAttribute('src');
    field('deposit').hidden = field('deposit').disabled = !hasDeposit();
    field('voucher-field').hidden = field('voucher-photo').disabled = !hasDeposit();
    field('details-field').hidden = field('details').disabled = !hasDifficulty();
    for (const control of form.querySelectorAll('input[required]:not([type]), textarea[required]')) {
      control.setCustomValidity(control.value && !control.value.trim() ? 'Ingrese un valor válido.' : '');
    }
    const depositDate = field('deposit-date');
    const noticeDate = field('date').value;
    const reportDate = field('report-date');
    depositDate.setCustomValidity(noticeDate && depositDate.value && depositDate.value < noticeDate ?
      'La fecha del depósito debe ser igual o posterior a la fecha de notificación.' : '');
    const lastDate = hasDeposit() ? depositDate.value || noticeDate : noticeDate;
    reportDate.setCustomValidity(lastDate && reportDate.value && reportDate.value < lastDate ?
      'La fecha del informe debe ser igual o posterior a la última actuación.' : '');
    pages.replaceChildren();
    render();
  }

  form.addEventListener('input', event => {
    if (event.target.type === 'file') return;
    if (event.target === field('promoter')) {
      clearSignature(signature ? 'Se retiró la firma al cambiar de promotor.' : '');
    }
    field('status').textContent = '';
    update();
  });

  function readPhoto(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function clearSignature(message = '') {
    signatureRequest++;
    signature = '';
    signatureInput.value = '';
    signatureStatus.className = 'field-help';
    signatureStatus.textContent = message;
  }

  signatureInput.addEventListener('change', async () => {
    const file = signatureInput.files[0];
    if (!file || signatureInput.disabled) return;
    const request = ++signatureRequest;
    signature = '';
    update();
    signatureStatus.className = 'field-help';
    signatureStatus.textContent = 'Cargando firma…';
    try {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
        throw new Error('Seleccione una imagen PNG, JPG o WebP de hasta 2 MB.');
      }
      const image = new Image();
      image.src = await readPhoto(file);
      await image.decode();
      if (request !== signatureRequest) return;
      signature = image.src;
      signatureStatus.textContent = 'Firma cargada. Aparecerá en el informe y en el PDF.';
      update();
    } catch (error) {
      if (request !== signatureRequest) return;
      signatureInput.value = '';
      signatureStatus.className = 'field-error';
      signatureStatus.textContent = error.message?.startsWith('Seleccione') ? error.message : 'No se pudo abrir la imagen. Seleccione otra imagen válida.';
    }
  });

  field('remove-signature').addEventListener('click', () => {
    clearSignature('Firma retirada.');
    update();
  });

  for (const annex of annexes) {
    annex.input.addEventListener('change', async () => {
      const selection = annex.input.files;
      const files = Array.from(selection);
      annex.images = [];
      annex.input.setCustomValidity(files.length ? 'Espere a que termine de cargarse la imagen.' : '');
      update();
      if (!files.length) return;
      try {
        if (files.length > 6) throw new Error('Seleccione hasta seis fotografías adicionales.');
        const images = [];
        for (const file of files) {
          if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) {
            throw new Error('Seleccione una imagen JPG, PNG o WebP de hasta 20 MB.');
          }
          const image = new Image();
          image.src = await readPhoto(file);
          await image.decode();
          if (annex.input.files !== selection) return;
          const scale = Math.min(1, 2400 / Math.max(image.naturalWidth, image.naturalHeight));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
          const context = canvas.getContext('2d');
          context.fillStyle = '#fff';
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          image.src = canvas.toDataURL('image/jpeg', 0.92);
          await image.decode();
          if (annex.input.files !== selection) return;
          images.push(image);
        }
        annex.images = images;
        annex.input.setCustomValidity('');
      } catch (error) {
        if (annex.input.files !== selection) return;
        const message = error.message?.startsWith('Seleccione') ? error.message : 'No se pudo leer la imagen. Seleccione otra foto.';
        annex.input.value = '';
        annex.input.setCustomValidity(message);
        annex.input.reportValidity();
      }
      update();
    });
  }

  function filename() {
    const number = field('number').value.replace(/[^\p{L}\p{N}._-]+/gu, '-').slice(0, 100);
    return 'Informe de notificación - ' + number;
  }

  function preparePrint() {
    const valid = Array.from(form.elements).every(control => !control.willValidate || control.validity.valid);
    window.P65Print.build(preview, valid);
    if (valid) document.title = filename();
  }

  window.addEventListener('beforeprint', () => {
    if (!panel.hidden) preparePrint();
  });
  field('print').addEventListener('click', () => {
    if (!form.reportValidity()) return;
    preparePrint();
    try {
      window.print();
    } catch {
      field('status').textContent = 'No se pudo abrir la impresión. Use Descargar PDF para guardar el informe.';
    } finally {
      document.title = baseTitle;
    }
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (field('pdf').disabled || !form.reportValidity()) return;
    field('pdf').disabled = true;
    field('status').textContent = 'Preparando el PDF…';
    try {
      preparePrint();
      await window.P65PDF.download(pages, filename());
      field('status').textContent = 'PDF descargado.';
    } catch {
      field('status').textContent = 'No se pudo generar el PDF. Intente descargarlo nuevamente.';
    } finally {
      document.title = baseTitle;
      field('pdf').disabled = false;
    }
  });

  form.addEventListener('reset', () => {
    clearSignature();
    for (const annex of annexes) {
      annex.input.setCustomValidity('');
      annex.images = [];
    }
    field('status').textContent = '';
    queueMicrotask(update);
  });

  update();
})();
