import { useState, type FormEvent } from 'react';
import { MapPin, Package, Search, X } from 'lucide-react';
import { Item, PeerLinkState, User } from '../types';
import { toLocalDateTimeInputValue } from '../utils/formatters';

interface BrowseMarketplacePageProps {
  state: PeerLinkState;
  currentUser: User;
  onCreateRequest: (payload: {
    itemId: string;
    quantity: number;
    requestedDueDate: string;
    purpose: string;
  }) => { ok: boolean; error?: string; conversationId?: string };
  onOpenConversation: (conversationId: string) => void;
}

export function BrowseMarketplacePage({
  state,
  currentUser,
  onCreateRequest,
  onOpenConversation,
}: BrowseMarketplacePageProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000);
    return toLocalDateTimeInputValue(d);
  });
  const [purpose, setPurpose] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{ text: string; convId?: string } | null>(null);

  const categories = ['All', ...Array.from(new Set(state.items.map((i) => i.category)))];

  const filteredItems = state.items.filter((item) => {
    const matchesCat = category === 'All' || item.category === category;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.locationHint.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  const handleBorrowSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setFormError(null);

    const isoDue = new Date(dueDate).toISOString();
    const res = onCreateRequest({
      itemId: selectedItem.id,
      quantity,
      requestedDueDate: Number.isNaN(new Date(dueDate).getTime()) ? dueDate : isoDue,
      purpose,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Could not submit borrowing request.');
      return;
    }

    const title = selectedItem.title;
    setSelectedItem(null);
    setPurpose('');
    setQuantity(1);
    setBannerMsg({
      text: `Borrow request sent for "${title}" and a private chat thread was created automatically.`,
      convId: res.conversationId,
    });
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Campus Lending Catalog</h1>
          <p className="text-sm text-slate-600 mt-1">
            Borrow verified academic and studio gear from peers with two-sided OTP return
            confirmation.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <div className="relative flex-1 sm:w-64">
            <label htmlFor="catalog-search" className="sr-only">
              Search campus items
            </label>
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="catalog-search"
              type="search"
              placeholder="Search cameras, lab gear..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>
      </div>

      {bannerMsg && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-sm text-emerald-900"
        >
          <span>{bannerMsg.text}</span>
          {bannerMsg.convId && (
            <button
              type="button"
              onClick={() => onOpenConversation(bannerMsg.convId!)}
              className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 whitespace-nowrap"
            >
              Open Conversation
            </button>
          )}
        </div>
      )}

      <div
        className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit"
        role="tablist"
        aria-label="Filter items by category"
      >
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={category === cat}
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              category === cat
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <Package className="w-8 h-8 text-slate-400 mx-auto mb-2" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-900">No matching campus items</p>
          <p className="text-xs text-slate-500 mt-1">
            Try clearing your search filter or choosing another category.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item) => {
            const owner = state.users.find((u) => u.id === item.ownerId);
            const isOwner = item.ownerId === currentUser.id;
            const isAdmin = currentUser.role === 'admin';
            const available = item.availableQty > 0;

            return (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-slate-100 overflow-hidden relative">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500">
                      {item.category} · {item.condition}
                    </p>
                    <h2 className="text-base font-semibold text-slate-900 mt-1">{item.title}</h2>
                    <p className="text-sm text-slate-600 mt-1.5 line-clamp-2">{item.description}</p>

                    <div className="mt-3 pt-3 border-t border-slate-100 space-y-1 text-xs text-slate-600">
                      <p>
                        Owner: <strong className="text-slate-800">{owner?.name ?? 'Student'}</strong>{' '}
                        · {owner?.department}
                      </p>
                      <p className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                        <span>{item.locationHint}</span>
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                    <span
                      data-testid={`item-qty-${item.id}`}
                      className={`text-xs font-mono tabular-nums font-medium ${
                        available ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {item.availableQty} of {item.totalQty} available
                    </span>

                    <button
                      type="button"
                      disabled={!available || isOwner || isAdmin}
                      onClick={() => {
                        setSelectedItem(item);
                        setQuantity(1);
                        setFormError(null);
                      }}
                      className={`px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                        isOwner || isAdmin || !available
                          ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          : 'bg-blue-700 text-white hover:bg-blue-800'
                      }`}
                    >
                      {isOwner
                        ? 'Your Listing'
                        : isAdmin
                          ? 'Admin View'
                          : available
                            ? 'Request to Borrow'
                            : 'Out of Stock'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="borrow-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 id="borrow-modal-title" className="text-base font-semibold text-slate-900">
                  Request to Borrow
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{selectedItem.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Close borrow request form"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleBorrowSubmit} className="p-6 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="borrow-qty"
                    className="block text-xs font-medium text-slate-800 mb-1"
                  >
                    Quantity (max {selectedItem.availableQty})
                  </label>
                  <input
                    id="borrow-qty"
                    type="number"
                    min={1}
                    max={selectedItem.availableQty}
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label
                    htmlFor="borrow-due"
                    className="block text-xs font-medium text-slate-800 mb-1"
                  >
                    Return due date
                  </label>
                  <input
                    id="borrow-due"
                    type="datetime-local"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="borrow-purpose"
                  className="block text-xs font-medium text-slate-800 mb-1"
                >
                  Course / project purpose
                </label>
                <textarea
                  id="borrow-purpose"
                  rows={2}
                  required
                  placeholder="Briefly explain how you'll use this item and preferred pickup time..."
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800"
                >
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
