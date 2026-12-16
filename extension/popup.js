import {finder} from '../modules/there/ui.js'
import {pref} from '../core/storage.js'

document.body.classList.toggle('night', !!await pref('night'))
finder(document.querySelector('#finder'), {popup:true}).open()
