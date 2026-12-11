import React, { useState, useEffect } from 'react';
import {
  Zap,
  ChevronDown,
  ChevronUp,
  Check,
  MessageCircle,
  Instagram,
  MapPin,
  ShoppingBag,
  Sparkles,
  Plus,
} from 'lucide-react';
import { PageDocument } from '../types/builder';
import {
  applyGlobalQuickBrandSync,
  parseBulkProductsText,
} from '../utils/creativeHelpers';

interface QuickPageCreativeBarProps {
  page: PageDocument;
  maxProductsPerBlock: number;
  onApplyPageUpdate: (updater: (prev: PageDocument) => PageDocument, label?: string) => void;
  onPlanLimitWarning?: (msg: string) => void;
}

export const QuickPageCreativeBar: React.FC<QuickPageCreativeBarProps> = ({
  page,
  maxProductsPerBlock,
  onApplyPageUpdate,
  onPlanLimitWarning,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [activeMode, setActiveMode] = useState<'brand' | 'bulk-products'>('brand');
  const [appliedSuccess, setAppliedSuccess] = useState(false);

  const profileBlock = page.blocks.find((b) => b.type === 'profile');
  const productsBlock = page.blocks.find((b) => b.type === 'products');
  const mapBlock = page.blocks.find((b) => b.type === 'map');

  // Extract initial values from current page blocks
  const [brandName, setBrandName] = useState(
    profileBlock?.type === 'profile' ? profileBlock.data.name : page.title
  );
  const [bio, setBio] = useState(
    profileBlock?.type === 'profile' ? profileBlock.data.bio : ''
  );
  const [whatsapp, setWhatsapp] = useState('');
  const [instagram, setInstagram] = useState('');
  const [address, setAddress] = useState(
    mapBlock?.type === 'map'
      ? mapBlock.data.address
      : profileBlock?.type === 'profile'
      ? profileBlock.data.locationText
      : ''
  );
  const [productBuyLabel, setProductBuyLabel] = useState(
    productsBlock?.type === 'products' && productsBlock.data.items[0]?.buyLabel
      ? productsBlock.data.items[0].buyLabel
      : 'Pedir no WhatsApp'
  );

  // Bulk products textarea
  const [bulkText, setBulkText] = useState('');
  const [replaceExistingProducts, setReplaceExistingProducts] = useState(false);

  useEffect(() => {
    const pBlk = page.blocks.find((b) => b.type === 'profile');
    if (pBlk?.type === 'profile') {
      setBrandName(pBlk.data.name);
      setBio(pBlk.data.bio);
    }
  }, [page.id]);

  const handleApplyBrandSync = () => {
    onApplyPageUpdate(
      (prev) =>
        applyGlobalQuickBrandSync(prev, {
          brandName,
          bio,
          whatsapp,
          instagram,
          address,
          productBuyLabel,
        }),
      'Preenchimento rápido da marca'
    );
    setAppliedSuccess(true);
    window.setTimeout(() => setAppliedSuccess(false), 2200);
  };

  const handleBulkAddProducts = () => {
    if (!bulkText.trim()) return;

    onApplyPageUpdate((prev) => {
      const existingProdBlock = prev.blocks.find((b) => b.type === 'products');
      const fallbackImg =
        existingProdBlock?.type === 'products' && existingProdBlock.data.items[0]?.image
          ? existingProdBlock.data.items[0].image
          : 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=800&q=85';

      const parsedItems = parseBulkProductsText({
        rawText: bulkText,
        defaultImage: fallbackImg,
        defaultBuyLabel: productBuyLabel || 'Pedir no WhatsApp',
        whatsappRaw: whatsapp,
      });

      if (parsedItems.length === 0) return prev;

      if (existingProdBlock) {
        return {
          ...prev,
          blocks: prev.blocks.map((blk) => {
            if (blk.type !== 'products') return blk;
            const baseList = replaceExistingProducts ? [] : blk.data.items;
            const combined = [...baseList, ...parsedItems];
            if (combined.length > maxProductsPerBlock) {
              onPlanLimitWarning?.(
                `Seu plano permite até ${maxProductsPerBlock} produtos por vitrine. Os primeiros ${maxProductsPerBlock} itens foram aplicados.`
              );
            }
            return {
              ...blk,
              data: {
                ...blk.data,
                items: combined.slice(0, maxProductsPerBlock),
              },
            };
          }),
        };
      }

      // If page had no products block yet, insert one
      return {
        ...prev,
        blocks: [
          ...prev.blocks,
          {
            id: `blk_prd_${Date.now()}`,
            type: 'products',
            visible: true,
            spacing: 'md',
            data: {
              sectionTitle: 'Nosso Catálogo',
              columns: 2,
              showPrices: true,
              items: parsedItems.slice(0, maxProductsPerBlock),
            },
          },
        ],
      };
    }, 'Adição de produtos em lote');

    setBulkText('');
    setAppliedSuccess(true);
    window.setTimeout(() => setAppliedSuccess(false), 2200);
  };

  return (
    <div className="bg-slate-900/95 border-b border-slate-800 px-3.5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
            expanded
              ? 'bg-emerald-500 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.3)]'
              : 'bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300'
          }`}
        >
          <Zap className="w-4 h-4 shrink-0" />
          <span>⚡ Assistente Rápido: Preencher Marca, WhatsApp & Produtos em Lote</span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0" />
          )}
        </button>

        {appliedSuccess && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-bold">
            <Check className="w-3.5 h-3.5" />
            <span>Aplicado em toda a página!</span>
          </span>
        )}
      </div>

      {expanded && (
        <div className="mt-3 p-3.5 sm:p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-4 text-xs">
          {/* Sub-mode switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800">
              <button
                type="button"
                onClick={() => setActiveMode('brand')}
                className={`px-3 py-2 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeMode === 'brand'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>1. Dados Gerais & WhatsApp Único</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveMode('bulk-products')}
                className={`px-3 py-2 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeMode === 'bulk-products'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>2. Cadastrar Vários Produtos de Uma Vez</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="text-slate-400 hover:text-white px-2 py-1 cursor-pointer"
            >
              Fechar
            </button>
          </div>

          {activeMode === 'brand' ? (
            <div className="space-y-3.5">
              <p className="text-slate-400 leading-relaxed">
                Preencha abaixo uma única vez: o sistema atualiza automaticamente seu{' '}
                <strong className="text-white">Nome, Bio, todos os botões de WhatsApp, Instagram, Mapa</strong> e{' '}
                <strong className="text-emerald-300">links de compra de todos os produtos</strong> sem precisar editar botão por botão.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Nome da Loja, Marca ou Profissional
                  </label>
                  <input
                    type="text"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder="Ex: Gelatto Sorveteria Artesanal"
                    className="w-full h-10 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-semibold focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-emerald-300 mb-1 flex items-center gap-1">
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp Principal com DDD (Aplica em Tudo)</span>
                  </label>
                  <input
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="Ex: 11 99999-9999"
                    className="w-full h-10 px-3 rounded-xl bg-slate-900 border border-emerald-500/40 text-white text-xs font-mono focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1 flex items-center gap-1">
                    <Instagram className="w-3.5 h-3.5 text-pink-400" />
                    <span>Instagram (@usuario)</span>
                  </label>
                  <input
                    type="text"
                    value={instagram}
                    onChange={(e) => setInstagram(e.target.value)}
                    placeholder="Ex: @gelattosorvetes"
                    className="w-full h-10 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Endereço / Localização (Sincroniza com Google Maps)</span>
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Ex: Av. Paulista, 1578 - São Paulo - SP"
                    className="w-full h-10 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Slogan ou Bio Curta
                  </label>
                  <input
                    type="text"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Ex: Sorvetes artesanais 100% naturais com delivery rápido."
                    className="w-full h-10 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Texto Padrão do Botão dos Produtos
                  </label>
                  <input
                    type="text"
                    value={productBuyLabel}
                    onChange={(e) => setProductBuyLabel(e.target.value)}
                    placeholder="Ex: Pedir no WhatsApp"
                    className="w-full h-10 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleApplyBrandSync}
                  className="w-full sm:w-auto h-11 px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  <span>Sincronizar Dados em Toda a Página Agora</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-slate-400 leading-relaxed">
                  Digite ou cole <strong className="text-white">vários produtos de uma só vez</strong> (um por linha no formato{' '}
                  <code className="text-emerald-300 bg-slate-900 px-1.5 py-0.5 rounded">
                    Nome do Produto - Preço
                  </code>
                  ). O sistema formata o <code className="text-emerald-300">R$</code> e gera o link de pedido automaticamente!
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setBulkText(
                      `Gelatto Pistache Siciliano - 24,90\nGelatto Chocolate Belga - 22,90\nGelatto Ninho com Nutella - 23,90\nGelatto Morango Fresco - 19,90\nTaça Especial da Casa - 34,90\nCasquinha Crocante - 14,90`
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-emerald-300 shrink-0 cursor-pointer"
                >
                  Preencher Exemplo
                </button>
              </div>

              <textarea
                rows={5}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={`Exemplo (1 produto por linha):\nGelatto Pistache - 24,90\nGelatto Chocolate Belga - 22,00\nTaça Especial - 34,90`}
                className="w-full p-3 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-mono leading-relaxed focus:outline-none focus:border-emerald-400 resize-y"
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={replaceExistingProducts}
                    onChange={(e) => setReplaceExistingProducts(e.target.checked)}
                    className="w-4 h-4 rounded accent-emerald-500"
                  />
                  <span>Substituir produtos atuais da vitrine (em vez de adicionar ao final)</span>
                </label>

                <button
                  type="button"
                  disabled={!bulkText.trim()}
                  onClick={handleBulkAddProducts}
                  className="w-full sm:w-auto h-11 px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 disabled:opacity-40 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Criar Todos os Produtos na Vitrine</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
