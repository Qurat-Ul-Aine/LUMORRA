import { useRef, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, ImagePlus, Link2, Star, Trash2, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { cn } from '@/src/lib/utils';
import { AdminProductImage } from '@/src/types/admin';

function SortableImageCard({
  image,
  isCover,
  onSetCover,
  onUpdateAlt,
  onRemove,
}: {
  image: AdminProductImage;
  isCover: boolean;
  onSetCover: () => void;
  onUpdateAlt: (alt: string) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: image.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'rounded-[20px] border bg-surface p-2.5 space-y-2 transition-shadow',
        isCover ? 'border-forest ring-1 ring-forest' : 'border-line',
        isDragging && 'opacity-75 shadow-floating z-10'
      )}
    >
      <div className="relative aspect-square rounded-[14px] overflow-hidden bg-surface-subtle">
        <img
          src={image.url}
          alt={image.alt || 'Product preview'}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder image"
          className="absolute top-1.5 start-1.5 w-11 h-11 lg:w-7 lg:h-7 rounded-full bg-surface/90 text-ink flex items-center justify-center shadow-card cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
        </button>

        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove image"
          className="absolute top-1.5 end-1.5 w-11 h-11 lg:w-7 lg:h-7 rounded-full bg-surface/90 text-error flex items-center justify-center shadow-card hover:bg-surface cursor-pointer"
        >
          <Trash2 className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
        </button>

        {isCover && (
          <span className="absolute bottom-1.5 start-1.5 px-2.5 py-0.5 rounded-full bg-forest text-white text-[10px] font-semibold">
            Cover
          </span>
        )}
      </div>

      <Input
        value={image.alt}
        onChange={(e) => onUpdateAlt(e.target.value)}
        placeholder="Alt text for SEO..."
        className="h-11 lg:h-8 text-xs lg:text-[11px] px-2.5"
      />

      {!isCover && (
        <button
          type="button"
          onClick={onSetCover}
          className="w-full min-h-[44px] lg:min-h-0 text-xs lg:text-[11px] font-medium text-forest dark:text-sage hover:underline flex items-center justify-center gap-1 py-1 cursor-pointer"
        >
          <Star className="h-3 w-3" />
          <span>Set as cover</span>
        </button>
      )}
    </div>
  );
}

interface ImageUploaderProps {
  images: AdminProductImage[];
  onChange: (next: AdminProductImage[]) => void;
}

export function ImageUploader({ images, onChange }: ImageUploaderProps) {
  const [urlInput, setUrlInput] = useState('');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const ingestFiles = (files: File[]) => {
    const valid = files.filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) {
      toast.error('Please drop image files (PNG, JPG, WebP).');
      return;
    }

    let currentList = [...images];
    valid.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        const item: AdminProductImage = {
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          url: reader.result,
          alt: file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '),
          isCover: currentList.length === 0,
        };
        currentList = [...currentList, item];
        onChange(currentList);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    ingestFiles(files);
    e.target.value = '';
  };

  const handleDropZoneDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFiles(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) {
      ingestFiles(files);
    }
  };

  const handleAddUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith('http') && !trimmed.startsWith('/')) {
      toast.error('Enter a valid relative path (/src/...) or https URL.');
      return;
    }
    onChange([
      ...images,
      {
        id: `img-${Date.now()}`,
        url: trimmed,
        alt: 'Product media',
        isCover: images.length === 0,
      },
    ]);
    setUrlInput('');
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = images.findIndex((i) => i.id === active.id);
    const newIndex = images.findIndex((i) => i.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(images, oldIndex, newIndex).map((img, i) => ({
      ...img,
      isCover: i === 0,
    }));
    onChange(reordered);
  };

  const setCover = (id: string) => {
    const idx = images.findIndex((i) => i.id === id);
    if (idx < 0) return;
    const moved = arrayMove(images, idx, 0).map((img, i) => ({ ...img, isCover: i === 0 }));
    onChange(moved);
  };

  return (
    <div className="space-y-4">
      {/* Drag-and-Drop File Upload Zone */}
      <div
        onDragEnter={(e) => {
          e.preventDefault();
          setIsDraggingFiles(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingFiles(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDraggingFiles(false);
        }}
        onDrop={handleDropZoneDrop}
        className={cn(
          'rounded-[20px] border-2 border-dashed p-5 transition-colors flex flex-col items-center justify-center text-center gap-2',
          isDraggingFiles
            ? 'border-forest bg-forest-soft/60'
            : 'border-line bg-surface-tint/60 hover:border-forest/40'
        )}
      >
        <div className="h-10 w-10 rounded-full bg-forest-soft text-forest dark:text-sage flex items-center justify-center">
          <UploadCloud className="h-5 w-5" />
        </div>
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-ink">
            Drag and drop product images here
          </p>
          <p className="text-[11px] text-muted-text">
            PNG, JPG, or WebP up to 10 MB. The first thumbnail automatically becomes the Cover image.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1 w-full max-w-lg">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] lg:min-h-[36px] gap-1.5"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>Browse files</span>
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileUpload}
            className="sr-only"
          />

          <div className="flex-1 min-w-[200px] flex gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Link2 className="h-3.5 w-3.5 text-muted-text absolute start-3 top-1/2 -translate-y-1/2" />
              <Input
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddUrl();
                  }
                }}
                placeholder="Or paste image path / URL"
                className="ps-8 h-11 lg:h-9 text-xs"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddUrl}
              className="min-h-[44px] lg:min-h-[36px]"
            >
              Add URL
            </Button>
          </div>
        </div>
      </div>

      {images.length > 0 && (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={images.map((i) => i.id)} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {images.map((img, index) => (
                <SortableImageCard
                  key={img.id}
                  image={img}
                  isCover={index === 0 || Boolean(img.isCover)}
                  onSetCover={() => setCover(img.id)}
                  onUpdateAlt={(alt) =>
                    onChange(images.map((item) => (item.id === img.id ? { ...item, alt } : item)))
                  }
                  onRemove={() =>
                    onChange(
                      images
                        .filter((item) => item.id !== img.id)
                        .map((item, idx) => ({ ...item, isCover: idx === 0 }))
                    )
                  }
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}
