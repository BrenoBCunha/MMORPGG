// Execute no console do editor em perfil limpo. O navegador lê apenas o arquivo escolhido.
(async () => {
  if (!document.querySelector('#manageModels')) throw Error('Abra o World Forge.')
  const picker = document.createElement('input')
  picker.type = 'file'
  picker.accept = '.json'
  const chosen = new Promise(resolve => { picker.onchange = () => resolve(picker.files[0]) })
  picker.click()
  const file = await chosen
  const item = JSON.parse(await file.text())
  const models = item.format === 'world-forge-glb-v1'
  if (models) {
    if (!Array.isArray(item.entries) || item.map) throw Error('Selecione a biblioteca privada.')
    for (const model of item.entries) {
      const bytes = new Blob(model.parts.map(hash => Uint8Array.from(atob(item.blocks[hash]), c => c.charCodeAt(0))))
      const digest = await crypto.subtle.digest('SHA-256', await bytes.arrayBuffer())
      const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
      if (model.id !== 'glb-' + hex) throw Error('GLB corrompido.')
    }
    if (item.libraries !== undefined) {
      if (!Array.isArray(item.libraries) || !item.libraries.every(l => l && typeof l.id === 'string' && typeof l.name === 'string' && (l.section === 'prop' || l.section === 'rock') && Array.isArray(l.modelIds))) {
        throw Error('Organização de bibliotecas inválida.')
      }
    }
  } else if (!Array.isArray(item.items) || !item.config?.visible) {
    throw Error('Biblioteca de materiais inválida.')
  }
  const name = models ? 'world-forge-models' : 'world-forge-materials'
  const request = indexedDB.open(name, 1)
  request.onupgradeneeded = () => request.result.createObjectStore('library')
  request.onerror = () => console.error(request.error)
  request.onsuccess = () => {
    const db = request.result
    const tx = db.transaction('library', 'readwrite')
    const store = tx.objectStore('library')
    const current = store.get('current')
    current.onsuccess = () => {
      if (current.result !== undefined) {
        console.error('Biblioteca presente. Abra um perfil limpo.')
        tx.abort()
        return
      }
      store.add(item, 'current')
    }
    tx.oncomplete = () => {
      db.close()
      console.info(name, (models ? item.entries : item.items).length, 'itens restaurados. Recarregue o editor.')
    }
    tx.onabort = () => db.close()
  }
})()
