# Digit4l Builder — Documentação Técnica e de Implantação

O **Digit4l Builder** é uma plataforma SaaS completa para criação simplificada, personalização visual e publicação de páginas digitais profissionais (lojinhas virtuais, catálogos, landing pages, links na bio, portfólios e cardápios digitais).

---

## 1. Arquitetura do Sistema

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4
- **Autenticação**: Firebase Authentication (Google Sign-In configurado automaticamente + suporte completo a E-mail/Senha e Recuperação de Senha)
- **Banco de Dados**: Cloud Firestore (Enterprise Edition) com isolamento estrito por `UID` e validação de limites de plano direto nas Security Rules (`firestore.rules`)
- **Armazenamento de Mídia**: Firebase Cloud Storage com fallback resiliente de compressão inteligente

### Estrutura de Diretórios

- `/firebase-blueprint.json`: Esquema canônico das entidades (`UserPublic`, `UserPrivate`, `PageDocument`, `LeadSubmission`, `AnalyticsEvent`) e caminhos do Firestore.
- `/firestore.rules`: Regras de segurança Zero-Trust implantadas no Cloud Firestore.
- `/security_spec.md` & `/firestore.rules.test.ts`: Especificação de invariantes de segurança e suíte de testes adversariais ("Dirty Dozen").
- `/src/types/builder.ts`: Tipagem completa dos 9 blocos, temas globais, planos e SEO.
- `/src/lib/firebase.ts`: Inicialização do SDK Firebase e tratamento padronizado de erros (`handleFirestoreError`).
- `/src/services/firestoreService.ts`: Camada de serviços para perfil, páginas, leads, estatísticas e upload de imagens.
- `/src/data/templates.ts`: Catálogo com os 7 modelos profissionais e motor de **Preenchimento Inteligente** (`buildPageFromSmartInput`).
- `/src/utils/exportHtml.ts`: Gerador de código HTML + CSS independente e exportador/validador de backups JSON.
- `/src/components/`:
  - `AuthScreen.tsx`: Login, cadastro, Google OAuth e recuperação de senha.
  - `TemplateAndOnboardingFlow.tsx`: Boas-vindas de primeiro acesso, galeria filtrável dos 7 modelos e formulário inteligente adaptativo.
  - `VisualEditor.tsx`: Editor visual completo com 9 tipos de blocos, histórico Undo/Redo (`Ctrl+Z`/`Ctrl+Y`), salvamento automático com debounce (`Ctrl+S`), QR Code e gavetas mobile.
  - `DashboardWorkspace.tsx`: Painel administrativo, gestão de assinatura (limite de 1 página no plano padrão), leads, estatísticas e configurações da conta.
  - `PublicPageView.tsx` & `PageRenderer.tsx`: Renderização pública otimizada (`/p/:slug`) com metadados SEO dinâmicos.

---

## 2. Configurações Externas no Console Firebase

1. **Firebase Authentication**:
   - O login com **Google** já está provisionado e pronto para uso.
   - Para utilizar o cadastro por **E-mail e Senha**, acesse **Firebase Console > Authentication > Sign-in method** e habilite o provedor **Email/Password**.
2. **Cloud Firestore & Regras de Segurança**:
   - O banco de dados e as regras de segurança (`firestore.rules`) já foram provisionados e implantados no projeto.
   - Para atualizar as regras manualmente via Firebase CLI:
     ```bash
     firebase deploy --only firestore:rules
     ```
3. **Build de Produção e Hospedagem**:
   - Para gerar o pacote otimizado de produção:
     ```bash
     npm run build
     ```
