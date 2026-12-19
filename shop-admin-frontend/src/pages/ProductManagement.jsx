import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Star,
  ImagePlus,
  Upload,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Package,
  FilterX,
} from "lucide-react";
import api, {
  formatCurrency,
  getErrorMessage,
  resolveMediaUrl,
} from "../services/api";
import { useToast } from "../context/contexts";

const INITIAL_FORM = {
  title: "",
  description: "",
  price: "",
  discountPrice: "",
  discount: "0",
  category: "",
  brand: "",
  stock: "0",
  sku: "",
  image: "",
  images: [],
  isFeatured: false,
  isActive: true,
};

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
];
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

const isValidProductImage = (val) => {
  const trimmed = String(val || "").trim();
  if (!trimmed) return false;
  if (/^\/api\/uploads\/products\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return !trimmed.includes("..");
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

export default function ProductManagement() {
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [lowStockThreshold, setLowStockThreshold] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters & pagination
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Modal & form state (all inside this single file)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [uploadingPrimary, setUploadingPrimary] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [isDraggingPrimary, setIsDraggingPrimary] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [discountSource, setDiscountSource] = useState("percent");
  const [saving, setSaving] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get("/categories/admin/all", { params: { limit: 100 } })
      .then(({ data }) => {
        if (!cancelled) setCategories(data.categories || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        page,
        limit: 10,
        sort,
        status: statusFilter,
        stockStatus: stockFilter,
      };
      if (search.trim()) params.search = search.trim();
      if (categoryFilter) params.category = categoryFilter;
      if (minPrice !== "" && Number.isFinite(Number(minPrice)) && Number(minPrice) >= 0) {
        params.minPrice = Number(minPrice);
      }
      if (maxPrice !== "" && Number.isFinite(Number(maxPrice)) && Number(maxPrice) >= 0) {
        params.maxPrice = Number(maxPrice);
      }
      if (
        params.minPrice !== undefined &&
        params.maxPrice !== undefined &&
        params.minPrice > params.maxPrice
      ) {
        setError("Min price filter cannot exceed Max price filter");
        setLoading(false);
        return;
      }

      const { data } = await api.get("/products/admin/all", { params });
      const nextTotalPages = Math.max(1, data.totalPages || 1);
      setProducts(data.products || []);
      setTotal(data.total || 0);
      setTotalPages(nextTotalPages);
      if (page > nextTotalPages) {
        setPage(nextTotalPages);
      }
      if (data.lowStockThreshold) {
        setLowStockThreshold(data.lowStockThreshold);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load products"));
    } finally {
      setLoading(false);
    }
  }, [
    page,
    sort,
    statusFilter,
    stockFilter,
    search,
    categoryFilter,
    minPrice,
    maxPrice,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  const resetFilters = () => {
    setSearch("");
    setCategoryFilter("");
    setStockFilter("all");
    setStatusFilter("all");
    setMinPrice("");
    setMaxPrice("");
    setSort("newest");
    setPage(1);
  };

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      ...INITIAL_FORM,
      category: categories[0]?.name || "",
    });
    setDiscountSource("percent");
    setFormErrors({});
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    const discounted = Number(
      (product.price * (1 - (product.discount || 0) / 100)).toFixed(2)
    );
    setEditingId(product._id);
    setForm({
      title: product.title || "",
      description: product.description || "",
      price: String(product.price ?? ""),
      discountPrice: product.discount > 0 ? String(discounted) : "",
      discount: String(product.discount ?? 0),
      category: product.category || "",
      brand: product.brand || "",
      stock: String(product.stock ?? 0),
      sku: product.sku || "",
      image: product.image || "",
      images: Array.isArray(product.images) ? product.images : [],
      isFeatured: Boolean(product.isFeatured),
      isActive: product.isActive !== false,
    });
    setDiscountSource("percent");
    setFormErrors({});
    setModalOpen(true);
  };

  const handlePriceChange = (val) => {
    const numPrice = Number(val);
    const numDisc = Number(form.discount || 0);
    let nextDiscountPrice = "";
    if (
      val !== "" &&
      Number.isFinite(numPrice) &&
      numPrice > 0 &&
      numDisc > 0 &&
      numDisc <= 100
    ) {
      nextDiscountPrice = String(
        Number((numPrice * (1 - numDisc / 100)).toFixed(2))
      );
    }
    setDiscountSource("percent");
    setForm((prev) => ({ ...prev, price: val, discountPrice: nextDiscountPrice }));
  };

  const handleDiscountPriceChange = (val) => {
    const numPrice = Number(form.price);
    const numDP = Number(val);
    let nextDisc = "0";
    if (
      val !== "" &&
      Number.isFinite(numPrice) &&
      numPrice > 0 &&
      Number.isFinite(numDP) &&
      numDP >= 0 &&
      numDP <= numPrice
    ) {
      nextDisc = String(Number((((numPrice - numDP) / numPrice) * 100).toFixed(2)));
    }
    setDiscountSource(val !== "" ? "price" : "percent");
    setForm((prev) => ({ ...prev, discountPrice: val, discount: nextDisc }));
  };

  const handleDiscountPercentChange = (val) => {
    const numPrice = Number(form.price);
    const numDisc = Number(val);
    let nextDP = "";
    if (
      val !== "" &&
      Number.isFinite(numPrice) &&
      numPrice > 0 &&
      Number.isFinite(numDisc) &&
      numDisc > 0 &&
      numDisc <= 100
    ) {
      nextDP = String(Number((numPrice * (1 - numDisc / 100)).toFixed(2)));
    }
    setDiscountSource("percent");
    setForm((prev) => ({ ...prev, discount: val, discountPrice: nextDP }));
  };

  const uploadImageFile = async (file) => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      throw new Error("Only JPG, PNG, WEBP, and GIF images are allowed");
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      throw new Error(`"${file.name}" exceeds the 5MB size limit`);
    }
    const { data } = await api.post("/products/upload", file, {
      headers: { "Content-Type": file.type },
    });
    if (!data?.url) {
      throw new Error("Image upload did not return an image path");
    }
    return data.url;
  };

  const handlePrimaryImageUpload = async (file) => {
    if (!file) return;
    setUploadingPrimary(true);
    setFormErrors((prev) => ({ ...prev, image: undefined }));
    try {
      const uploadedUrl = await uploadImageFile(file);
      setForm((prev) => ({ ...prev, image: uploadedUrl }));
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to upload primary image");
      setFormErrors((prev) => ({ ...prev, image: msg }));
      toast.error(msg);
    } finally {
      setUploadingPrimary(false);
    }
  };

  const handleGalleryFilesUpload = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const remainingSlots = 20 - form.images.length;
    if (remainingSlots <= 0) {
      setFormErrors((prev) => ({
        ...prev,
        gallery: "Cannot attach more than 20 gallery images",
      }));
      return;
    }

    const filesToUpload = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      toast.error(`Only ${remainingSlots} more gallery image(s) can be added`);
    }

    setUploadingGallery(true);
    setFormErrors((prev) => ({ ...prev, gallery: undefined }));
    try {
      const uploadedUrls = [];
      for (const file of filesToUpload) {
        const url = await uploadImageFile(file);
        uploadedUrls.push(url);
      }
      setForm((prev) => {
        const nextImages = [...prev.images];
        for (const url of uploadedUrls) {
          if (!nextImages.includes(url)) {
            nextImages.push(url);
          }
        }
        return { ...prev, images: nextImages };
      });
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to upload gallery image");
      setFormErrors((prev) => ({ ...prev, gallery: msg }));
      toast.error(msg);
    } finally {
      setUploadingGallery(false);
    }
  };

  const removeGalleryImage = (url) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((item) => item !== url),
    }));
  };

  const validateForm = () => {
    const errs = {};
    const trimmedTitle = form.title.trim();
    const trimmedDesc = form.description.trim();
    const trimmedCat = form.category.trim();
    if (trimmedTitle.length < 2 || trimmedTitle.length > 150) {
      errs.title = "Product name must be between 2 and 150 characters";
    }
    if (trimmedDesc.length < 5 || trimmedDesc.length > 2000) {
      errs.description = "Description must be between 5 and 2000 characters";
    }
    const priceNum = form.price === "" ? Number.NaN : Number(form.price);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      errs.price = "Price must be greater than 0";
    }
    if (form.discountPrice !== "") {
      const dpNum = Number(form.discountPrice);
      if (!Number.isFinite(dpNum) || dpNum < 0 || dpNum > priceNum) {
        errs.discountPrice = "Discount price must be between 0 and Price";
      }
    }
    const discNum = form.discount === "" ? 0 : Number(form.discount);
    if (!Number.isFinite(discNum) || discNum < 0 || discNum > 100) {
      errs.discount = "Discount % must be between 0 and 100";
    }
    if (trimmedCat.length < 2 || trimmedCat.length > 80) {
      errs.category = "Category must be between 2 and 80 characters";
    }
    if (form.brand.trim().length > 80) {
      errs.brand = "Brand cannot exceed 80 characters";
    }
    if (form.sku.trim().length > 64) {
      errs.sku = "SKU cannot exceed 64 characters";
    }
    const stockTrimmed = String(form.stock ?? "").trim();
    const stockNum = stockTrimmed === "" ? Number.NaN : Number(stockTrimmed);
    if (!Number.isInteger(stockNum) || stockNum < 0) {
      errs.stock = "Stock must be a non-negative integer";
    }
    if (!isValidProductImage(form.image)) {
      errs.image = "Please upload a primary product image";
    }
    if (form.images.length > 20) {
      errs.gallery = "Cannot attach more than 20 gallery images";
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        discount: Number(form.discount || 0),
        ...(discountSource === "price" &&
          form.discountPrice !== "" && {
            discountPrice: Number(form.discountPrice),
          }),
        category: form.category.trim(),
        brand: form.brand.trim(),
        stock: Number(form.stock),
        sku: form.sku.trim().toUpperCase(),
        image: form.image.trim(),
        images: form.images,
        isFeatured: Boolean(form.isFeatured),
        isActive: Boolean(form.isActive),
      };

      if (editingId) {
        await api.put(`/products/${editingId}`, payload);
        toast.success("Product updated successfully");
      } else {
        await api.post("/products", payload);
        toast.success("Product created successfully");
      }

      setModalOpen(false);
      await loadProducts();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to save product"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/products/${deleteTarget._id}`);
      toast.success(`Deleted "${deleteTarget.title}"`);
      setDeleteTarget(null);
      await loadProducts();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to delete product"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Products Catalog
          </h2>
          <p className="text-sm text-slate-500">
            Manage store products, pricing, discounts, SKUs, and visibility ({total} total).
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 self-start px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-sm font-bold shadow-md shadow-indigo-500/20 transition-all cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by product name, brand, category, or SKU..."
              className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-300 text-sm bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-600"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-600"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat._id} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={stockFilter}
            onChange={(e) => {
              setStockFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-600"
          >
            <option value="all">All Stock Levels</option>
            <option value="in-stock">In Stock (&gt; {lowStockThreshold})</option>
            <option value="low-stock">Low Stock (1 - {lowStockThreshold})</option>
            <option value="out-of-stock">Out of Stock (0)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-600"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              value={minPrice}
              onChange={(e) => {
                setMinPrice(e.target.value);
                setPage(1);
              }}
              placeholder="Min ₹"
              className="w-28 px-3 py-1.5 rounded-xl border border-slate-300 text-sm"
            />
            <span className="text-slate-400 text-xs font-semibold">to</span>
            <input
              type="number"
              min="0"
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                setPage(1);
              }}
              placeholder="Max ₹"
              className="w-28 px-3 py-1.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="newest">Sort: Newest</option>
            <option value="price-low">Price: Low to High</option>
            <option value="price-high">Price: High to Low</option>
            <option value="stock-low">Stock: Low to High</option>
            <option value="stock-high">Stock: High to Low</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 border border-slate-200 ml-auto cursor-pointer"
          >
            <FilterX className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {error ? (
          <div className="p-8 text-center text-sm text-rose-700">{error}</div>
        ) : loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading products...
          </div>
        ) : products.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Package className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-slate-700">
              No products match your filters
            </p>
            <p className="text-xs text-slate-500">
              Try clearing filters or click &ldquo;Add Product&rdquo; to create one.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Product</th>
                  <th className="py-3.5 px-4">Category &amp; Brand</th>
                  <th className="py-3.5 px-4">Price</th>
                  <th className="py-3.5 px-4">Stock</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {products.map((prod) => {
                  const finalPrice = Number(
                    (prod.price * (1 - (prod.discount || 0) / 100)).toFixed(2)
                  );
                  return (
                    <tr
                      key={prod._id}
                      className="hover:bg-indigo-50/30 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3.5">
                          <img
                            src={
                              resolveMediaUrl(prod.image) ||
                              "https://placehold.co/56x56?text=No+Img"
                            }
                            alt={prod.title}
                            onError={(e) => {
                              e.currentTarget.src =
                                "https://placehold.co/56x56?text=Img";
                            }}
                            className="h-12 w-12 rounded-xl object-cover border border-slate-200 shadow-2xs shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-slate-900 truncate max-w-[230px]">
                                {prod.title}
                              </p>
                              {prod.isFeatured && (
                                <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500 shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                              {prod.sku ? `SKU: ${prod.sku}` : "No SKU"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
                          {prod.category}
                        </span>
                        <p className="text-xs text-slate-500 mt-1">
                          {prod.brand || "Generic"}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums">
                        <p className="font-extrabold text-slate-900">
                          {formatCurrency(finalPrice)}
                        </p>
                        {prod.discount > 0 && (
                          <p className="text-xs text-slate-400">
                            <span className="line-through">
                              {formatCurrency(prod.price)}
                            </span>{" "}
                            <span className="text-emerald-600 font-bold">
                              -{prod.discount}%
                            </span>
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                            prod.stock === 0
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : prod.stock <= lowStockThreshold
                              ? "bg-amber-50 text-amber-800 border border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              prod.stock === 0
                                ? "bg-rose-500"
                                : prod.stock <= lowStockThreshold
                                ? "bg-amber-500"
                                : "bg-emerald-500"
                            }`}
                          />
                          {prod.stock === 0
                            ? "Out of Stock"
                            : `${prod.stock} in stock`}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
                            prod.isActive !== false
                              ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                              : "bg-slate-100 text-slate-600 border border-slate-200"
                          }`}
                        >
                          {prod.isActive !== false ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(prod)}
                            className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                            title="Edit Product"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(prod)}
                            className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Product"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium">
              Page {page} of {totalPages} ({total} products)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-semibold disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-semibold disabled:opacity-40 hover:bg-slate-50"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Modal (Inside Single JSX File) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="animate-modal bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {editingId ? "Edit Product" : "Add New Product"}
                </h3>
                <p className="text-xs text-slate-500">
                  Configure pricing, SKU, stock, and storefront media.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, title: e.target.value }))
                    }
                    placeholder="e.g. Wireless Noise-Cancelling Headphones"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-600"
                  />
                  {formErrors.title && (
                    <p className="text-xs text-rose-600 mt-1">
                      {formErrors.title}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    SKU (Optional, Unique)
                  </label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        sku: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="e.g. SE-AUD-001"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Description *
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="Detailed product features and specifications..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-600"
                />
                {formErrors.description && (
                  <p className="text-xs text-rose-600 mt-1">
                    {formErrors.description}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Regular Price (₹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => handlePriceChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                  {formErrors.price && (
                    <p className="text-xs text-rose-600 mt-1">
                      {formErrors.price}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Discount Price (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.discountPrice}
                    onChange={(e) => handleDiscountPriceChange(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                  {formErrors.discountPrice && (
                    <p className="text-xs text-rose-600 mt-1">
                      {formErrors.discountPrice}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Discount (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={form.discount}
                    onChange={(e) => handleDiscountPercentChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                  {formErrors.discount && (
                    <p className="text-xs text-rose-600 mt-1">
                      {formErrors.discount}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Category *
                  </label>
                  <input
                    list="product-category-options"
                    value={form.category}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, category: e.target.value }))
                    }
                    placeholder="Select or type category"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                  <datalist id="product-category-options">
                    {categories.map((cat) => (
                      <option key={cat._id} value={cat.name} />
                    ))}
                  </datalist>
                  {formErrors.category && (
                    <p className="text-xs text-rose-600 mt-1">
                      {formErrors.category}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Brand
                  </label>
                  <input
                    type="text"
                    value={form.brand}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, brand: e.target.value }))
                    }
                    placeholder="e.g. Sony"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Stock Quantity *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.stock}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, stock: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                  {formErrors.stock && (
                    <p className="text-xs text-rose-600 mt-1">
                      {formErrors.stock}
                    </p>
                  )}
                </div>
              </div>

              {/* Primary + Gallery Manual Image Upload */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    Primary Product Image *
                  </label>

                  {isValidProductImage(form.image) ? (
                    <div className="flex items-center gap-4 p-3 rounded-xl bg-white border border-slate-200">
                      <img
                        src={resolveMediaUrl(form.image)}
                        alt="Primary product preview"
                        className="h-20 w-20 rounded-xl object-cover border border-slate-200 shrink-0 shadow-2xs"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate">
                          Primary image ready
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          JPG, PNG, WEBP, or GIF (max 5MB)
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-2.5">
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer">
                            {uploadingPrimary ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Uploading...
                              </>
                            ) : (
                              <>
                                <Upload className="h-3.5 w-3.5" />
                                Change Image
                              </>
                            )}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/gif"
                              disabled={uploadingPrimary}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = "";
                                handlePrimaryImageUpload(file);
                              }}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            disabled={uploadingPrimary}
                            onClick={() =>
                              setForm((prev) => ({ ...prev, image: "" }))
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <label
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingPrimary(true);
                      }}
                      onDragLeave={() => setIsDraggingPrimary(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDraggingPrimary(false);
                        const file = e.dataTransfer.files?.[0];
                        handlePrimaryImageUpload(file);
                      }}
                      className={`flex flex-col items-center justify-center gap-1.5 p-5 rounded-xl border-2 border-dashed transition-colors cursor-pointer bg-white ${
                        isDraggingPrimary
                          ? "border-indigo-500 bg-indigo-50/50"
                          : "border-slate-300 hover:border-indigo-400"
                      }`}
                    >
                      {uploadingPrimary ? (
                        <Loader2 className="h-6 w-6 text-indigo-600 animate-spin" />
                      ) : (
                        <Upload className="h-6 w-6 text-slate-400" />
                      )}
                      <span className="text-xs font-bold text-slate-700">
                        {uploadingPrimary
                          ? "Uploading primary image..."
                          : "Click to upload or drag & drop product image"}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        JPG, PNG, WEBP, GIF up to 5MB
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        disabled={uploadingPrimary}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          handlePrimaryImageUpload(file);
                        }}
                        className="hidden"
                      />
                    </label>
                  )}

                  {formErrors.image && (
                    <p className="text-xs text-rose-600 mt-1.5">
                      {formErrors.image}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-bold text-slate-700">
                      Additional Gallery Images (Optional)
                    </label>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {form.images.length} / 20
                    </span>
                  </div>

                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer">
                    {uploadingGallery ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Uploading gallery images...
                      </>
                    ) : (
                      <>
                        <ImagePlus className="h-4 w-4" />
                        Upload Gallery Images
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      disabled={uploadingGallery || form.images.length >= 20}
                      onChange={(e) => {
                        const files = e.target.files;
                        handleGalleryFilesUpload(files);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>

                  {formErrors.gallery && (
                    <p className="text-xs text-rose-600 mt-1.5">
                      {formErrors.gallery}
                    </p>
                  )}

                  {form.images.length > 0 && (
                    <div className="flex flex-wrap gap-2.5 mt-3">
                      {form.images.map((imgSrc) => (
                        <div
                          key={imgSrc}
                          className="relative group h-16 w-16 rounded-xl border border-slate-300 overflow-hidden bg-white shadow-2xs"
                        >
                          <img
                            src={resolveMediaUrl(imgSrc)}
                            alt="Gallery"
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removeGalleryImage(imgSrc)}
                            className="absolute top-0.5 right-0.5 h-5 w-5 rounded-full bg-rose-600 text-white flex items-center justify-center opacity-90 hover:opacity-100 cursor-pointer"
                            title="Remove gallery image"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Toggles */}
              <div className="flex flex-wrap gap-6 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        isFeatured: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded text-indigo-600"
                  />
                  Featured Product
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        isActive: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded text-indigo-600"
                  />
                  Active (Visible on Storefront)
                </label>
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingPrimary || uploadingGallery}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60 text-white text-sm font-bold shadow-md shadow-indigo-500/20"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Update Product"
                    : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Before Delete */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="animate-modal bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">
              Delete Product?
            </h3>
            <p className="text-sm text-slate-600">
              Are you sure you want to permanently delete{" "}
              <span className="font-bold text-slate-900">
                {deleteTarget.title}
              </span>
              ? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold"
              >
                {deleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
