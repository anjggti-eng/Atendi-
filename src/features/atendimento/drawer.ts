// Estado de abertura do drawer de resposta automática na barra lateral.
// Fica num módulo próprio para Sidebar e AppLayout compartilharem o mesmo
// estado sem descer props pelo container.

import { makeAutoObservable } from 'mobx';

class AtendimentoDrawer {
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

export const atendimentoDrawer = new AtendimentoDrawer();
