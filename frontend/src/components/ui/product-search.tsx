import * as React from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronsUpDown, Package, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Product } from "@/lib/products";
import { formatMADFull } from "@/lib/moroccan-utils";

interface ProductSearchProps {
  products: Product[];
  value?: string;
  onSelect: (product: Product | null) => void;
  placeholder?: string;
  disabled?: boolean;
}

export function ProductSearch({
  products,
  value,
  onSelect,
  placeholder,
  disabled = false,
}: ProductSearchProps) {
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");

  const selectedProduct = React.useMemo(
    () => products.find((p) => p.id === value),
    [products, value]
  );

  const filteredProducts = React.useMemo(() => {
    if (!searchQuery) return products;
    const query = searchQuery.toLowerCase();
    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(query) ||
        product.sku.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query)
    );
  }, [products, searchQuery]);

  const handleSelect = (productId: string) => {
    if (productId === "__clear__") {
      onSelect(null);
      setOpen(false);
      setSearchQuery("");
      return;
    }
    const product = products.find((p) => p.id === productId);
    onSelect(product || null);
    setOpen(false);
    setSearchQuery("");
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    onSelect(null);
    setSearchQuery("");
  };

  return (
    <div className="relative">
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between relative"
          disabled={disabled}
        >
          {selectedProduct ? (
            <div className="flex items-center gap-2 flex-1 min-w-0 pr-6">
              <Package className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <span className="min-w-0 break-words text-left leading-snug sm:truncate">{selectedProduct.name}</span>
              <span className="hidden sm:inline text-xs text-muted-foreground ml-auto flex-shrink-0">
                {selectedProduct.sku}
              </span>
            </div>
          ) : (
            <span className="text-muted-foreground">{placeholder ?? t('ui.searchProduct')}</span>
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(400px,calc(100vw-2rem))] p-0" align="start" collisionPadding={12}>
        {/* shouldFilter=false: we handle filtering manually via filteredProducts */}
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={t('texts.searchByNameSkuOrCategory')}
            value={searchQuery}
            onValueChange={setSearchQuery}
          />
          <CommandList className="max-h-[min(320px,45dvh)]">
            <CommandEmpty>{t('texts.noProductsFound')}</CommandEmpty>
            <CommandGroup>
              {selectedProduct && (
                <CommandItem
                  value="__clear__"
                  onSelect={handleSelect}
                  className="text-muted-foreground"
                >
                  <X className="h-4 w-4 mr-2" />
                  {t('texts.clearSelection')}
                </CommandItem>
              )}
              {filteredProducts.map((product) => (
                <CommandItem
                  key={product.id}
                  value={product.id}
                  onSelect={() => handleSelect(product.id)}
                  className="flex items-start gap-2.5 rounded-none border-b border-border px-2.5 py-2.5 last:border-b-0 data-[selected=true]:shadow-[inset_3px_0_0_hsl(var(--primary))]"
                >
                  <Check
                    className={cn(
                      "h-4 w-4 mt-0.5 flex-shrink-0 text-primary",
                      selectedProduct?.id === product.id
                        ? "opacity-100"
                        : "opacity-0"
                    )}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="break-words text-sm font-semibold leading-snug text-foreground">
                      {product.name}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                      <span className="rounded border border-primary/20 bg-primary/5 px-1.5 font-mono text-slate-700">
                        {product.sku}
                      </span>
                      <span>{product.category}</span>
                    </p>
                    <p className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-primary whitespace-nowrap">
                        {formatMADFull(product.price)}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
                          product.stock <= 0 ? "bg-red-100 text-red-700"
                            : product.stock <= (product.minStock || 0) ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800",
                        )}
                      >
                        Stock: {product.stock}
                      </span>
                    </p>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
    {selectedProduct && !disabled && (
      <Button
        variant="ghost"
        size="icon"
        className="absolute right-8 top-1/2 z-10 h-6 w-6 -translate-y-1/2 hover:bg-destructive/10 hover:text-destructive"
        onClick={handleClear}
        type="button"
        title={t('texts.clearSelection')}
        aria-label={t('texts.clearSelection')}
      >
        <X className="h-3 w-3" />
      </Button>
    )}
    </div>
  );
}
