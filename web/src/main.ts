import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { ready } from './lib/core'

await ready()
mount(App, { target: document.getElementById('app')! })
