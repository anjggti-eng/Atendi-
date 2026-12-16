// Estado de abertura do drawer do Agente Muse na barra lateral.
// Módulo próprio (como no atendimento) para Sidebar e AppLayout compartilharem
// o mesmo estado sem descer props pelo container.

import { makeAutoObservable } from 'mobx';

class AgenteDrawerState {
  aberto = false;

  constructor() {
    makeAutoObservable(this);
  }

  toggle(): void {
    this.aberto = !this.aberto;
  }

  abrir(): void {
    this.aberto = true;
  }

  fechar(): void {
    this.aberto = false;
  }
}

export const agenteDrawer = new AgenteDrawerState();
