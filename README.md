# Nexo Fiscal · Central de Documentos Fiscais Eletrônicos

Protótipo visual e de fluxo de alta fidelidade para demonstração das principais operações fiscais brasileiras:

- **NF-e** (Modelo 55) — Nota Fiscal Eletrônica de mercadorias (`DANFE`)
- **NFS-e** (Padrão Nacional) — Nota Fiscal de Serviço Eletrônica (`DANFSe`)
- **CT-e** (Modelo 57) — Conhecimento de Transporte Eletrônico (`DACTE`)
- **MDF-e** (Modelo 58) — Manifesto Eletrônico de Documentos Fiscais (`DAMDFE`)
- **CIOT** (ANTT / IPEF) — Código Identificador da Operação de Transporte (`Extrato CIOT`)

## Destaques de interface e UX

- **Zero componentes nativos do navegador** — selects pesquisáveis, calendários, seletores de período, switches, checkboxes, tooltips, modais, drawers, toasts e command palette (`Ctrl+K`) 100% customizados.
- **Tema escuro e tema claro** com alternância instantânea e persistência em `localStorage`.
- **Fluxo fiscal interativo** (`#/fluxo`) demonstrando visualmente e passo a passo como os 5 documentos se encadeiam em diferentes cenários (Carga com TAC, Frota própria e Serviços logísticos).
- **Assistente de emissão em etapas** para cada modelo, com preenchimento automático de exemplo, validações em tempo real, resumo dinâmico e simulação animada de transmissão e autorização.
- **Pré-visualização de documentos auxiliares** (`DANFE`, `DANFSe`, `DACTE`, `DAMDFE` e `Extrato CIOT`) e visualizador de XML com destaque de sintaxe.
- **100% responsivo** para desktop, tablet e celular.

## Como executar localmente

Por ser uma aplicação estática (HTML, CSS e JavaScript puro), basta servir a pasta com qualquer servidor HTTP local:

```bash
npx serve .
```

> Os dados exibidos são fictícios e gerados localmente para fins de demonstração.
