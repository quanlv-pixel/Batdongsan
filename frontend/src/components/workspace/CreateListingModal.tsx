'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useDictionary } from '@/i18n';
import { apiClient } from '@/lib/api-client';
import { compressImageIfNeeded } from '@/lib/image-compress';
import { localizeApiError } from '@/lib/i18n-errors';
import {
  CreateListingInput,
  MyListingItem,
  PropertyType,
  ReceivedMlsShareListing,
  RentalPeriod,
  TransactionType,
} from '@/types';

interface CreateListingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialListing?: (MyListingItem | ReceivedMlsShareListing) | null;
  prefillDraft?: Partial<CreateListingInput> | null;
  onSuccess: (newListing: MyListingItem) => void;
}

interface ListingPhotoItem {
  id: string;
  previewUrl: string;
  uploadedUrl?: string;
  isUploading: boolean;
  isObjectUrl?: boolean;
  name: string;
}

const MAX_IMAGES = 12;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const PROPERTY_TYPES: PropertyType[] = [
  'APARTMENT',
  'HOUSE',
  'VILLA',
  'LAND',
  'COMMERCIAL',
  'OTHER',
];

export function CreateListingModal({
  isOpen,
  onClose,
  initialListing = null,
  prefillDraft = null,
  onSuccess,
}: CreateListingModalProps) {
  const dict = useDictionary();
  const isEditMode = Boolean(initialListing);

  const [title, setTitle] = useState(
    initialListing?.title ?? prefillDraft?.title ?? '',
  );
  const [transactionType, setTransactionType] = useState<TransactionType>(
    initialListing?.transactionType ?? prefillDraft?.transactionType ?? 'FOR_SALE',
  );
  const [rentalPeriod, setRentalPeriod] = useState<RentalPeriod>(
    initialListing?.rentalPeriod ?? prefillDraft?.rentalPeriod ?? 'MONTH',
  );
  const [propertyType, setPropertyType] = useState<PropertyType>(
    initialListing?.propertyType ?? prefillDraft?.propertyType ?? 'APARTMENT',
  );
  const [priceVnd, setPriceVnd] = useState(
    initialListing?.priceVnd ?? prefillDraft?.priceVnd ?? '',
  );
  const [areaSqm, setAreaSqm] = useState(
    initialListing?.areaSqm !== undefined
      ? String(initialListing.areaSqm)
      : prefillDraft?.areaSqm !== undefined
        ? String(prefillDraft.areaSqm)
        : '',
  );
  const [province, setProvince] = useState(
    initialListing?.province ?? prefillDraft?.province ?? 'TP. Hồ Chí Minh',
  );
  const [district, setDistrict] = useState(
    initialListing?.district ?? prefillDraft?.district ?? 'Quận 1',
  );
  const [ward, setWard] = useState(
    initialListing
      ? initialListing.ward ?? ''
      : prefillDraft?.ward ?? 'Phường Bến Nghé',
  );
  const [streetAddress, setStreetAddress] = useState(
    initialListing?.streetAddress ?? prefillDraft?.streetAddress ?? '',
  );
  const [description, setDescription] = useState(
    initialListing?.description ?? prefillDraft?.description ?? '',
  );
  const [imageUrl, setImageUrl] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [photos, setPhotos] = useState<ListingPhotoItem[]>(() =>
    (initialListing?.images ?? []).map((img, idx) => ({
      id: `existing_${img.id || idx}`,
      previewUrl: img.url,
      uploadedUrl: img.url,
      isUploading: false,
      name: img.url.split('/').pop() || `Ảnh ${idx + 1}`,
    })),
  );
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const photosRef = useRef<ListingPhotoItem[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isUploadingAny = photos.some((p) => p.isUploading);

  // Keep ref in sync with latest photos outside render for unmount cleanup
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  // Revoke any object URLs on unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      for (const item of photosRef.current) {
        if (item.isObjectUrl && typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(item.previewUrl);
        }
      }
    };
  }, []);

  // Close lightbox or modal on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        if (lightboxUrl) {
          setLightboxUrl(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, lightboxUrl]);

  if (!isOpen) return null;

  const processSelectedFiles = async (fileList: FileList | File[]) => {
    setUploadError(null);
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const remainingSlots = MAX_IMAGES - photos.length;
    if (remainingSlots <= 0) {
      setUploadError(dict.Workspace.createModal.maxImagesReached);
      return;
    }

    const acceptedFiles: File[] = [];
    let skippedReason: string | null = null;

    for (const file of incoming) {
      if (acceptedFiles.length >= remainingSlots) {
        skippedReason = dict.Workspace.createModal.maxImagesReached;
        break;
      }
      const isValidMime =
        ALLOWED_MIME_TYPES.has(file.type.toLowerCase()) ||
        /\.(jpe?g|png|webp|gif|avif)$/i.test(file.name);
      if (!isValidMime) {
        skippedReason = dict.Workspace.createModal.invalidFileType;
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        skippedReason = dict.Workspace.createModal.fileTooLarge;
        continue;
      }
      acceptedFiles.push(file);
    }

    if (skippedReason) {
      setUploadError(skippedReason);
    }

    if (acceptedFiles.length === 0) return;

    // Create instant optimistic preview tiles while files compress & upload
    const pendingItems: ListingPhotoItem[] = acceptedFiles.map((file, idx) => {
      let previewUrl = '';
      let isObjectUrl = false;
      if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        try {
          previewUrl = URL.createObjectURL(file);
          isObjectUrl = true;
        } catch {
          previewUrl = '';
          isObjectUrl = false;
        }
      }
      return {
        id: `photo_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
        previewUrl,
        isUploading: true,
        isObjectUrl,
        name: file.name,
      };
    });

    setPhotos((prev) => [...prev, ...pendingItems]);

    try {
      const preparedFiles = await Promise.all(
        acceptedFiles.map((file) => compressImageIfNeeded(file)),
      );
      const response = await apiClient.uploadListingImages(preparedFiles);

      setPhotos((prev) =>
        prev.map((item) => {
          const pendingIdx = pendingItems.findIndex((p) => p.id === item.id);
          if (pendingIdx === -1) return item;
          const uploaded = response.files[pendingIdx];
          if (!uploaded) return item;
          if (item.isObjectUrl && typeof URL.revokeObjectURL === 'function') {
            URL.revokeObjectURL(item.previewUrl);
          }
          return {
            ...item,
            previewUrl: uploaded.url,
            uploadedUrl: uploaded.url,
            isUploading: false,
            isObjectUrl: false,
          };
        }),
      );
    } catch (err: unknown) {
      // Remove failed pending tiles and revoke their blob URLs
      const failedIds = new Set(pendingItems.map((p) => p.id));
      for (const p of pendingItems) {
        if (p.isObjectUrl && typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(p.previewUrl);
        }
      }
      setPhotos((prev) => prev.filter((item) => !failedIds.has(item.id)));
      const message =
        err instanceof Error && err.message
          ? err.message
          : dict.Workspace.createModal.uploadFailed;
      setUploadError(message);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void processSelectedFiles(e.target.files);
    }
    // Reset input value so picking the same file again still triggers onChange
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processSelectedFiles(e.dataTransfer.files);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLFormElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const pastedImages: File[] = [];
    for (const item of Array.from(items)) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) pastedImages.push(file);
      }
    }
    if (pastedImages.length > 0) {
      e.preventDefault();
      void processSelectedFiles(pastedImages);
    }
  };

  const handleAddImageUrl = () => {
    setUploadError(null);
    const trimmed = imageUrl.trim();
    if (!trimmed) return;
    if (!/^https?:\/\/.+/.test(trimmed)) {
      setUploadError(dict.Workspace.createModal.invalidImageUrl);
      return;
    }
    if (photos.length >= MAX_IMAGES) {
      setUploadError(dict.Workspace.createModal.maxImagesReached);
      return;
    }
    if (photos.some((p) => p.uploadedUrl === trimmed)) {
      setImageUrl('');
      return;
    }
    setPhotos((prev) => [
      ...prev,
      {
        id: `url_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        previewUrl: trimmed,
        uploadedUrl: trimmed,
        isUploading: false,
        name: trimmed,
      },
    ]);
    setImageUrl('');
  };

  const handleRemoveImage = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.isObjectUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleSetAsCover = (index: number) => {
    if (index <= 0 || index >= photos.length) return;
    setPhotos((prev) => {
      const next = [...prev];
      const [chosen] = next.splice(index, 1);
      next.unshift(chosen);
      return next;
    });
  };

  const handleMoveImage = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= photos.length) return;
    setPhotos((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (isUploadingAny) {
      setErrorMessage(dict.Workspace.createModal.waitForUploads);
      return;
    }

    if (title.trim().length < 5) {
      setErrorMessage(dict.Workspace.createModal.fieldTitlePlaceholder);
      return;
    }

    if (description.trim().length < 10) {
      setErrorMessage(dict.Workspace.createModal.fieldDescriptionPlaceholder);
      return;
    }

    const priceNum = parseInt(priceVnd.replace(/\D/g, ''), 10);
    if (isNaN(priceNum) || priceNum <= 0) {
      setErrorMessage(dict.Workspace.createModal.fieldPricePlaceholder);
      return;
    }

    const areaNum = parseFloat(areaSqm);
    if (isNaN(areaNum) || areaNum < 1) {
      setErrorMessage(dict.Workspace.createModal.fieldAreaPlaceholder);
      return;
    }

    if (!province.trim() || !district.trim()) {
      setErrorMessage(dict.Workspace.createModal.fieldProvincePlaceholder);
      return;
    }

    const uploadedUrls = photos
      .map((p) => p.uploadedUrl)
      .filter((url): url is string => typeof url === 'string' && url.length > 0);

    const payload: CreateListingInput = {
      title: title.trim(),
      description: description.trim(),
      propertyType,
      transactionType,
      rentalPeriod: transactionType === 'FOR_RENT' ? rentalPeriod : undefined,
      priceVnd: String(priceNum),
      areaSqm: areaNum,
      province: province.trim(),
      district: district.trim(),
      ward: ward.trim() || undefined,
      streetAddress: streetAddress.trim() || undefined,
      images: uploadedUrls.length > 0 ? uploadedUrls : undefined,
    };

    setIsLoading(true);
    try {
      if (isEditMode && initialListing) {
        const updated = await apiClient.updateListing(initialListing.id, {
          ...payload,
          rentalPeriod: transactionType === 'FOR_RENT' ? rentalPeriod : null,
          ward: ward.trim(),
          streetAddress: streetAddress.trim(),
          images: uploadedUrls,
        });
        onSuccess(updated);
        onClose();
      } else {
        const created = await apiClient.createListing(payload);
        setTitle('');
        setPriceVnd('');
        setAreaSqm('');
        setStreetAddress('');
        setDescription('');
        setPhotos([]);
        setImageUrl('');
        setUploadError(null);
        onSuccess(created);
        onClose();
      }
    } catch (err: unknown) {
      setErrorMessage(localizeApiError(err, dict, dict.Errors.loadListingsFailed));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-listing-modal-title"
      data-testid="create-listing-modal"
    >
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden my-8">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div>
            <h2
              id="create-listing-modal-title"
              className="text-lg font-bold text-[#142B4A]"
            >
              {isEditMode
                ? dict.Workspace.createModal.editTitle
                : dict.Workspace.createModal.title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isEditMode
                ? dict.Workspace.createModal.editSubtitle
                : dict.Workspace.createModal.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
            aria-label="Đóng"
            data-testid="create-listing-close-btn"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          onPaste={handlePaste}
          className="p-6 space-y-4 max-h-[75vh] overflow-y-auto"
        >
          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2"
              data-testid="create-listing-error"
            >
              <span className="material-symbols-outlined text-base shrink-0 mt-0.5">
                error
              </span>
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {dict.Workspace.createModal.fieldTitle} <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={dict.Workspace.createModal.fieldTitlePlaceholder}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm text-[#142B4A] focus:outline-none focus:border-[#0F766E] focus:ring-1 focus:ring-[#0F766E]"
              data-testid="create-listing-title-input"
            />
          </div>

          {/* Transaction Type & Property Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {dict.Workspace.createModal.fieldTransactionType}
              </label>
              <select
                value={transactionType}
                onChange={(e) => setTransactionType(e.target.value as TransactionType)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm text-[#142B4A] focus:outline-none focus:border-[#0F766E] bg-white"
                data-testid="create-listing-transaction-select"
              >
                <option value="FOR_SALE">Mua bán (FOR_SALE)</option>
                <option value="FOR_RENT">Cho thuê (FOR_RENT)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {dict.Workspace.createModal.fieldPropertyType}
              </label>
              <select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value as PropertyType)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm text-[#142B4A] focus:outline-none focus:border-[#0F766E] bg-white"
                data-testid="create-listing-property-type-select"
              >
                {PROPERTY_TYPES.map((pt) => (
                  <option key={pt} value={pt}>
                    {pt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Rental Period (if FOR_RENT) */}
          {transactionType === 'FOR_RENT' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {dict.Workspace.createModal.fieldRentalPeriod}
              </label>
              <select
                value={rentalPeriod}
                onChange={(e) => setRentalPeriod(e.target.value as RentalPeriod)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm text-[#142B4A] focus:outline-none focus:border-[#0F766E] bg-white"
              >
                <option value="MONTH">Theo tháng (MONTH)</option>
                <option value="QUARTER">Theo quý (QUARTER)</option>
                <option value="YEAR">Theo năm (YEAR)</option>
              </select>
            </div>
          )}

          {/* Price & Area */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {dict.Workspace.createModal.fieldPrice} <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={priceVnd}
                onChange={(e) => setPriceVnd(e.target.value)}
                placeholder={dict.Workspace.createModal.fieldPricePlaceholder}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm text-[#142B4A] focus:outline-none focus:border-[#0F766E]"
                data-testid="create-listing-price-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {dict.Workspace.createModal.fieldArea} <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step="0.1"
                min="1"
                required
                value={areaSqm}
                onChange={(e) => setAreaSqm(e.target.value)}
                placeholder={dict.Workspace.createModal.fieldAreaPlaceholder}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm text-[#142B4A] focus:outline-none focus:border-[#0F766E]"
                data-testid="create-listing-area-input"
              />
            </div>
          </div>

          {/* Location Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {dict.Workspace.createModal.fieldProvince}
              </label>
              <input
                type="text"
                required
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                placeholder={dict.Workspace.createModal.fieldProvincePlaceholder}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-[#142B4A] focus:outline-none focus:border-[#0F766E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {dict.Workspace.createModal.fieldDistrict}
              </label>
              <input
                type="text"
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder={dict.Workspace.createModal.fieldDistrictPlaceholder}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-[#142B4A] focus:outline-none focus:border-[#0F766E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {dict.Workspace.createModal.fieldWard}
              </label>
              <input
                type="text"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                placeholder={dict.Workspace.createModal.fieldWardPlaceholder}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-[#142B4A] focus:outline-none focus:border-[#0F766E]"
              />
            </div>
          </div>

          {/* Street Address (Internal) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {dict.Workspace.createModal.fieldStreet}
            </label>
            <input
              type="text"
              value={streetAddress}
              onChange={(e) => setStreetAddress(e.target.value)}
              placeholder={dict.Workspace.createModal.fieldStreetPlaceholder}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm text-[#142B4A] focus:outline-none focus:border-[#0F766E]"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {dict.Workspace.createModal.fieldDescription} <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={dict.Workspace.createModal.fieldDescriptionPlaceholder}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm text-[#142B4A] focus:outline-none focus:border-[#0F766E] resize-none"
              data-testid="create-listing-description-input"
            />
          </div>

          {/* Property Images — Device Upload, Drag & Drop, Camera, & URL */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                {dict.Workspace.createModal.fieldImages}
              </label>
              <span
                className="text-[11px] font-semibold text-slate-500"
                data-testid="listing-images-counter"
              >
                {photos.length} / {MAX_IMAGES}
              </span>
            </div>

            {/* Hidden Native File Inputs (Desktop Documents/Explorer + Mobile Gallery & Camera) */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileInputChange}
              className="hidden"
              data-testid="listing-image-file-input"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileInputChange}
              className="hidden"
              data-testid="listing-image-camera-input"
            />

            {/* Interactive Dropzone */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => {
                if (photos.length < MAX_IMAGES) {
                  fileInputRef.current?.click();
                }
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && photos.length < MAX_IMAGES) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              data-testid="listing-image-dropzone"
              className={`rounded-xl border-2 border-dashed p-5 text-center transition-all cursor-pointer select-none ${
                isDragging
                  ? 'border-[#0F766E] bg-teal-50/70 scale-[1.01]'
                  : photos.length >= MAX_IMAGES
                    ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                    : 'border-slate-300 bg-slate-50/60 hover:border-[#0F766E] hover:bg-teal-50/30'
              }`}
            >
              <div className="w-11 h-11 mx-auto mb-2.5 rounded-full bg-teal-50 border border-teal-100 text-[#0F766E] flex items-center justify-center">
                <span className="material-symbols-outlined text-2xl">
                  {isUploadingAny ? 'cloud_sync' : 'add_photo_alternate'}
                </span>
              </div>
              <p className="text-xs font-medium text-slate-700">
                {isUploadingAny
                  ? dict.Workspace.createModal.uploadingImages
                  : dict.Workspace.createModal.dropzoneHint}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {dict.Workspace.createModal.uploadFormatsHint}
              </p>

              {/* Primary Action Buttons */}
              <div
                className="mt-3.5 flex flex-wrap items-center justify-center gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  disabled={photos.length >= MAX_IMAGES}
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="listing-add-image-btn"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="material-symbols-outlined text-base">upload_file</span>
                  <span>{dict.Workspace.createModal.uploadFromDevice}</span>
                </button>

                <button
                  type="button"
                  disabled={photos.length >= MAX_IMAGES}
                  onClick={() => cameraInputRef.current?.click()}
                  data-testid="listing-camera-image-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="material-symbols-outlined text-base text-[#0F766E]">
                    photo_camera
                  </span>
                  <span>{dict.Workspace.createModal.takePhoto}</span>
                </button>
              </div>
            </div>

            {/* Upload Validation / Error Alert */}
            {uploadError && (
              <div
                role="alert"
                data-testid="listing-upload-error"
                className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-base shrink-0">warning</span>
                  <span>{uploadError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setUploadError(null)}
                  className="text-amber-700 hover:text-amber-900 font-bold"
                  aria-label="Đóng cảnh báo"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Uploaded Photos Grid with Cover Badge, Reorder, Zoom & Delete */}
            {photos.length > 0 && (
              <div
                className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 pt-1"
                data-testid="listing-photos-grid"
              >
                {photos.map((photo, idx) => (
                  <div
                    key={photo.id}
                    data-testid={`listing-photo-card-${idx}`}
                    className={`relative rounded-xl overflow-hidden border bg-slate-100 flex flex-col ${
                      idx === 0
                        ? 'border-[#0F766E] ring-1 ring-[#0F766E]/30'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                      {photo.previewUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={photo.previewUrl}
                          alt={photo.name || `Ảnh ${idx + 1}`}
                          onClick={() => !photo.isUploading && setLightboxUrl(photo.previewUrl)}
                          className={`w-full h-full object-cover cursor-zoom-in transition-transform hover:scale-105 ${
                            photo.isUploading ? 'opacity-50 blur-[1px]' : ''
                          }`}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <span className="material-symbols-outlined text-2xl">image</span>
                        </div>
                      )}

                      {/* Cover Badge */}
                      {idx === 0 && (
                        <span
                          data-testid="listing-photo-cover-badge"
                          className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-[#0F766E] text-white text-[10px] font-semibold shadow-sm"
                        >
                          {dict.Workspace.createModal.coverBadge}
                        </span>
                      )}

                      {/* Uploading Overlay */}
                      {photo.isUploading && (
                        <div className="absolute inset-0 bg-slate-900/35 flex items-center justify-center">
                          <span className="material-symbols-outlined text-white text-xl animate-spin">
                            progress_activity
                          </span>
                        </div>
                      )}

                      {/* Quick Remove Button (always visible & touch-friendly) */}
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(photo.id)}
                        data-testid={`remove-photo-btn-${idx}`}
                        title={dict.Workspace.createModal.removeImage}
                        aria-label={dict.Workspace.createModal.removeImage}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/70 hover:bg-rose-600 text-white flex items-center justify-center transition-colors shadow-xs"
                      >
                        <span className="material-symbols-outlined text-sm">close</span>
                      </button>
                    </div>

                    {/* Touch-friendly Controls Footer */}
                    <div className="px-1.5 py-1 bg-white border-t border-slate-100 flex items-center justify-between gap-1">
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveImage(idx, -1)}
                          title={dict.Workspace.createModal.moveLeft}
                          aria-label={dict.Workspace.createModal.moveLeft}
                          className="p-0.5 rounded text-slate-500 hover:bg-slate-100 hover:text-[#142B4A] disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <span className="material-symbols-outlined text-sm">chevron_left</span>
                        </button>
                        <button
                          type="button"
                          disabled={idx === photos.length - 1}
                          onClick={() => handleMoveImage(idx, 1)}
                          title={dict.Workspace.createModal.moveRight}
                          aria-label={dict.Workspace.createModal.moveRight}
                          className="p-0.5 rounded text-slate-500 hover:bg-slate-100 hover:text-[#142B4A] disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <span className="material-symbols-outlined text-sm">chevron_right</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-0.5">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => handleSetAsCover(idx)}
                            data-testid={`set-cover-btn-${idx}`}
                            title={dict.Workspace.createModal.setAsCover}
                            aria-label={dict.Workspace.createModal.setAsCover}
                            className="p-0.5 rounded text-amber-500 hover:bg-amber-50"
                          >
                            <span className="material-symbols-outlined text-sm">star</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={photo.isUploading}
                          onClick={() => setLightboxUrl(photo.previewUrl)}
                          title={dict.Workspace.createModal.previewImage}
                          aria-label={dict.Workspace.createModal.previewImage}
                          className="p-0.5 rounded text-slate-500 hover:bg-slate-100 hover:text-[#0F766E] disabled:opacity-30"
                        >
                          <span className="material-symbols-outlined text-sm">zoom_in</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Collapsible Optional URL Input */}
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => setShowUrlInput((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-[#0F766E] transition-colors"
              >
                <span className="material-symbols-outlined text-sm">
                  {showUrlInput ? 'expand_less' : 'link'}
                </span>
                <span>{dict.Workspace.createModal.addByUrlToggle}</span>
              </button>

              {showUrlInput && (
                <div className="flex gap-2 mt-2">
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddImageUrl();
                      }
                    }}
                    placeholder="https://images.unsplash.com/..."
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-[#142B4A] focus:outline-none focus:border-[#0F766E]"
                    data-testid="listing-image-url-input"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                    data-testid="listing-add-url-btn"
                  >
                    {dict.Workspace.createModal.addUrlButton}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-50 transition-colors"
            >
              {dict.Workspace.createModal.cancel}
            </button>
            <button
              type="submit"
              disabled={isLoading || isUploadingAny}
              className="px-5 py-2 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D655E] transition-all shadow-sm flex items-center gap-2 disabled:opacity-50"
              data-testid="create-listing-submit-btn"
            >
              {(isLoading || isUploadingAny) && (
                <span className="material-symbols-outlined text-base animate-spin">
                  progress_activity
                </span>
              )}
              <span>
                {isUploadingAny
                  ? dict.Workspace.createModal.uploadingImages
                  : isLoading
                    ? dict.Workspace.createModal.saving
                    : isEditMode
                      ? dict.Workspace.createModal.saveChanges
                      : dict.Workspace.createModal.submitDraft}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Fullscreen Lightbox Preview */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Đóng xem ảnh"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
          >
            <span className="material-symbols-outlined text-2xl">close</span>
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxUrl}
            alt="Xem trước ảnh bất động sản"
            className="max-w-full max-h-[85vh] rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

export default CreateListingModal;

