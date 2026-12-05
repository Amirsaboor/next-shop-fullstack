'use client';

import { Extension, mergeAttributes, type JSONContent } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { TextStyleKit } from '@tiptap/extension-text-style';
import Typography from '@tiptap/extension-typography';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useRef, useState } from 'react';

import { useRequestClient } from '@/hooks/use-request-client';

type StaticPageEditorProps = {
  content: JSONContent;
  onChange: (content: JSONContent) => void;
};

type ToolButtonProps = {
  label: string;
  title: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
};

const selectClass =
  'h-9 rounded-lg border border-[#e7e2d9] bg-white px-2 text-[11px] text-[#42484d] outline-none transition focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#202526] dark:text-white/80';

function ToolButton({ label, title, active = false, disabled = false, onClick }: ToolButtonProps) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-35 ${
        active
          ? 'border-[#ff5a1f]/30 bg-[#fff0e9] text-[#e94b12] dark:bg-[#ff5a1f]/15 dark:text-[#ff9a76]'
          : 'border-transparent text-[#60666b] hover:border-[#e7e2d9] hover:bg-[#f5f3ed] dark:text-white/65 dark:hover:border-white/10 dark:hover:bg-white/[0.06]'
      }`}
    >
      {label}
    </button>
  );
}

const TextIndent = Extension.create({
  name: 'textIndent',
  addGlobalAttributes() {
    return [{
      types: ['paragraph', 'heading'],
      attributes: {
        indent: {
          default: 0,
          parseHTML: (element) => Number.parseInt(element.style.marginInlineStart, 10) || 0,
          renderHTML: (attributes) => {
            const indent = Math.min(Math.max(Number(attributes.indent) || 0, 0), 4);
            return indent ? { style: `margin-inline-start: ${indent}rem;` } : {};
          },
        },
      },
    }];
  },
});

const StyledTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: null,
        parseHTML: (element) => element.style.backgroundColor || null,
        renderHTML: (attributes) => attributes.backgroundColor
          ? { style: `background-color: ${attributes.backgroundColor};` }
          : {},
      },
    };
  },
});

const StyledTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: null,
        parseHTML: (element) => element.style.backgroundColor || null,
        renderHTML: (attributes) => attributes.backgroundColor
          ? { style: `background-color: ${attributes.backgroundColor};` }
          : {},
      },
    };
  },
});

const ImageWithCaption = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element) => element.style.width || null,
        renderHTML: (attributes) =>
          attributes.width ? { style: `width: ${attributes.width}; max-width: 100%;` } : {},
      },
      caption: {
        default: null,
        parseHTML: (element) => element.closest('figure')?.querySelector('figcaption')?.textContent ?? null,
        renderHTML: () => ({}),
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: 'figure',
        getAttrs: (element) => {
          if (!(element instanceof HTMLElement)) return false;
          const image = element.querySelector('img');
          if (!image) return false;
          return {
            src: image.getAttribute('src'),
            alt: image.getAttribute('alt'),
            title: image.getAttribute('title'),
            width: image.style.width || null,
            caption: element.querySelector('figcaption')?.textContent ?? null,
          };
        },
      },
      { tag: 'img[src]' },
    ];
  },
  renderHTML({ node, HTMLAttributes }) {
    const image = ['img', mergeAttributes(HTMLAttributes)];
    const caption = typeof node.attrs.caption === 'string' ? node.attrs.caption.trim() : '';
    return caption
      ? ['figure', { class: 'page-content-image' }, image, ['figcaption', {}, caption]]
      : ['figure', { class: 'page-content-image' }, image];
  },
});

export default function StaticPageEditor({ content, onChange }: StaticPageEditorProps) {
  const request = useRequestClient();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const imagePositionRef = useRef<number | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4, 5, 6] },
        link: { openOnClick: false, autolink: true },
      }),
      TextStyleKit,
      TextIndent,
      TextAlign.configure({ types: ['heading', 'paragraph', 'tableCell', 'tableHeader'] }),
      Highlight.configure({ multicolor: true }),
      Subscript,
      Superscript,
      Typography.configure({
        doubleQuotes: { rtl: { open: '»', close: '«' } },
        singleQuotes: { rtl: { open: '›', close: '‹' } },
      }),
      ImageWithCaption.configure({ allowBase64: false, inline: false }),
      Table.configure({ resizable: true }),
      TableRow,
      StyledTableHeader,
      StyledTableCell,
    ],
    content,
    textDirection: 'rtl',
    editorProps: {
      attributes: {
        dir: 'rtl',
        class: 'tiptap min-h-[320px] px-5 py-4 text-sm leading-8 text-[#303438] outline-none dark:text-white/85',
      },
    },
    onUpdate: ({ editor: currentEditor }) => onChange(currentEditor.getJSON()),
  });

  function toggleList(type: 'bullet' | 'ordered') {
    if (!editor) return;

    const chain = editor.chain().focus();
    if (editor.isActive('heading')) chain.splitBlock();

    if (type === 'bullet') chain.toggleBulletList().run();
    else chain.toggleOrderedList().run();
  }

  function addLink() {
    if (!editor) return;

    const currentHref = editor.getAttributes('link').href as string | undefined;
    const href = window.prompt(currentHref ? 'آدرس جدید لینک را وارد کنید:' : 'آدرس لینک را وارد کنید:', currentHref ?? '');
    if (href === null) return;
    if (!href.trim()) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }

    const value = href.trim();
    if (!value.startsWith('/') && !/^https?:\/\//i.test(value) && !/^mailto:/i.test(value) && !/^tel:/i.test(value)) {
      window.alert('آدرس باید با / یا http:// یا https:// یا mailto: یا tel: شروع شود.');
      return;
    }

    editor.chain().focus().extendMarkRange('link').setLink({ href: value }).run();
  }

  function chooseImage() {
    if (!editor || uploadingImage) return;
    imagePositionRef.current = editor.state.selection.from;
    imageInputRef.current?.click();
  }

  async function uploadImage(file: File) {
    if (!editor) return;

    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const result = await request<{ url: string }>({
        method: 'post',
        url: '/api/admin/pages/upload',
        data: formData,
        errorTitle: 'بارگذاری تصویر صفحه',
      });

      const imageUrl = result?.data?.url;
      if (!imageUrl) return;

      const caption = window.prompt('زیرنویس تصویر (اختیاری):')?.trim() || null;
      const position = imagePositionRef.current;
      const chain = editor.chain().focus();
      if (position !== null) chain.setTextSelection(position);
      chain.insertContent({ type: 'image', attrs: { src: imageUrl, alt: file.name, caption, width: null } }).run();
    } finally {
      setUploadingImage(false);
      imagePositionRef.current = null;
    }
  }

  function updateImageCaption() {
    if (!editor || !editor.isActive('image')) return;
    const currentCaption = editor.getAttributes('image').caption ?? '';
    const caption = window.prompt('زیرنویس تصویر:', currentCaption);
    if (caption === null) return;
    editor.chain().focus().updateAttributes('image', { caption: caption.trim() || null }).run();
  }

  function updateImageWidth(width: string) {
    if (!editor || !editor.isActive('image')) return;
    editor.chain().focus().updateAttributes('image', { width: width || null }).run();
  }

  if (!editor) {
    return <div className="min-h-[380px] animate-pulse rounded-xl bg-[#f1efe9] dark:bg-white/[0.04]" />;
  }

  const imageActive = editor.isActive('image');
  const activeBlock = editor.isActive('heading') ? 'heading' : 'paragraph';
  const currentIndent = Number(editor.getAttributes(activeBlock).indent ?? 0);
  const currentTextStyle = editor.getAttributes('textStyle');

  return (
    <section className="overflow-hidden rounded-xl border border-[#e6e1d8] bg-white dark:border-white/10 dark:bg-[#202526]">
      <div className="flex flex-wrap items-center gap-1 border-b border-[#eae6de] bg-[#faf9f6] p-2 dark:border-white/10 dark:bg-white/[0.025]">
        <ToolButton label="B" title="ضخیم" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} />
        <ToolButton label="I" title="مورب" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} />
        <ToolButton label="U" title="زیرخط" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()} />
        <ToolButton label="S" title="خط‌خورده" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()} />
        <ToolButton label="x₂" title="زیرنویس" active={editor.isActive('subscript')} onClick={() => editor.chain().focus().toggleSubscript().run()} />
        <ToolButton label="x²" title="بالانویس" active={editor.isActive('superscript')} onClick={() => editor.chain().focus().toggleSuperscript().run()} />
        <ToolButton label="کد" title="کد درون‌خطی" active={editor.isActive('code')} onClick={() => editor.chain().focus().toggleCode().run()} />
        <span className="mx-1 h-6 w-px bg-[#e5e0d7] dark:bg-white/10" />

        <select aria-label="نوع متن" className={selectClass} value={editor.isActive('heading') ? String(editor.getAttributes('heading').level) : 'p'} onChange={(event) => {
          const value = event.target.value;
          if (value === 'p') editor.chain().focus().setParagraph().run();
          else editor.chain().focus().toggleHeading({ level: Number(value) as 1 | 2 | 3 | 4 | 5 | 6 }).run();
        }}>
          <option value="p">پاراگراف</option>
          {[1, 2, 3, 4, 5, 6].map((level) => <option key={level} value={level}>تیتر {level}</option>)}
        </select>
        <ToolButton label="کد بلوکی" title="بلوک کد" active={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()} />
        <span className="mx-1 h-6 w-px bg-[#e5e0d7] dark:bg-white/10" />

        <ToolButton label="راست" title="راست‌چین" active={editor.getAttributes(editor.isActive('heading') ? 'heading' : 'paragraph').textAlign === 'right'} onClick={() => editor.chain().focus().setTextAlign('right').run()} />
        <ToolButton label="وسط" title="وسط‌چین" active={editor.getAttributes(editor.isActive('heading') ? 'heading' : 'paragraph').textAlign === 'center'} onClick={() => editor.chain().focus().setTextAlign('center').run()} />
        <ToolButton label="چپ" title="چپ‌چین" active={editor.getAttributes(editor.isActive('heading') ? 'heading' : 'paragraph').textAlign === 'left'} onClick={() => editor.chain().focus().setTextAlign('left').run()} />
        <ToolButton label="دوطرفه" title="تمام‌چین" active={editor.getAttributes(activeBlock).textAlign === 'justify'} onClick={() => editor.chain().focus().setTextAlign('justify').run()} />
        <ToolButton label="تورفتگی +" title="افزایش تورفتگی" disabled={currentIndent >= 4} onClick={() => editor.chain().focus().updateAttributes(activeBlock, { indent: Math.min(currentIndent + 1, 4) }).run()} />
        <ToolButton label="تورفتگی −" title="کاهش تورفتگی" disabled={currentIndent <= 0} onClick={() => editor.chain().focus().updateAttributes(activeBlock, { indent: Math.max(currentIndent - 1, 0) }).run()} />
        <select aria-label="جهت متن" className={selectClass} defaultValue="rtl" onChange={(event) => editor.chain().focus().setTextDirection(event.target.value as 'rtl' | 'ltr' | 'auto').run()}>
          <option value="rtl">جهت RTL</option>
          <option value="ltr">جهت LTR</option>
          <option value="auto">خودکار</option>
        </select>
        <span className="mx-1 h-6 w-px bg-[#e5e0d7] dark:bg-white/10" />

        <select aria-label="فونت" className={selectClass} defaultValue="" onChange={(event) => {
          if (event.target.value) editor.chain().focus().setFontFamily(event.target.value).run();
          else editor.chain().focus().unsetFontFamily().run();
        }}>
          <option value="">فونت پیش‌فرض</option>
          <option value="var(--font-vazirmatn), sans-serif">وزیرمتن</option>
          <option value="Tahoma, sans-serif">Tahoma</option>
          <option value="Arial, sans-serif">Arial</option>
          <option value="Georgia, serif">Georgia</option>
          <option value="monospace">Monospace</option>
        </select>
        <select aria-label="اندازه فونت" className={selectClass} value={currentTextStyle.fontSize ?? ''} onChange={(event) => {
          if (event.target.value) editor.chain().focus().setFontSize(event.target.value).run();
          else editor.chain().focus().unsetFontSize().run();
        }}>
          <option value="">اندازه</option>
          {['12px', '14px', '16px', '18px', '20px', '24px', '28px', '32px', '36px'].map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
        <select aria-label="فاصله خطوط" className={selectClass} defaultValue="" onChange={(event) => {
          if (event.target.value) editor.chain().focus().setLineHeight(event.target.value).run();
          else editor.chain().focus().unsetLineHeight().run();
        }}>
          <option value="">فاصله خطوط</option>
          {['1', '1.25', '1.5', '1.75', '2'].map((height) => <option key={height} value={height}>{height}</option>)}
        </select>
        <label className="flex h-9 items-center gap-1 rounded-lg border border-transparent px-2 text-[10px] text-[#60666b] hover:bg-[#f5f3ed] dark:text-white/65 dark:hover:bg-white/[0.06]">
          رنگ متن
          <input aria-label="رنگ متن" type="color" className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0" onChange={(event) => editor.chain().focus().setColor(event.target.value).run()} />
        </label>
        <label className="flex h-9 items-center gap-1 rounded-lg border border-transparent px-2 text-[10px] text-[#60666b] hover:bg-[#f5f3ed] dark:text-white/65 dark:hover:bg-white/[0.06]">
          پس‌زمینه
          <input aria-label="رنگ پس‌زمینه متن" type="color" className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0" onChange={(event) => editor.chain().focus().setBackgroundColor(event.target.value).run()} />
        </label>
        <ToolButton label="هایلایت" title="هایلایت زرد" active={editor.isActive('highlight')} onClick={() => editor.chain().focus().toggleHighlight({ color: '#fff19a' }).run()} />
        <ToolButton label="پاک‌سازی" title="پاک‌کردن قالب‌بندی" onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()} />
        <span className="mx-1 h-6 w-px bg-[#e5e0d7] dark:bg-white/10" />

        <ToolButton label="• فهرست" title="فهرست نشانه‌دار" active={editor.isActive('bulletList')} onClick={() => toggleList('bullet')} />
        <ToolButton label="۱. فهرست" title="فهرست شماره‌دار" active={editor.isActive('orderedList')} onClick={() => toggleList('ordered')} />
        <ToolButton label="نقل‌قول" title="نقل‌قول" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
        <span className="mx-1 h-6 w-px bg-[#e5e0d7] dark:bg-white/10" />

        <ToolButton label="لینک" title="افزودن یا حذف لینک" active={editor.isActive('link')} onClick={addLink} />
        <ToolButton label={uploadingImage ? 'در حال بارگذاری…' : 'تصویر'} title="انتخاب و بارگذاری تصویر" disabled={uploadingImage} onClick={chooseImage} />
        <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" className="hidden" onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) void uploadImage(file);
          event.currentTarget.value = '';
        }} />
        <select aria-label="اندازه تصویر انتخاب‌شده" className={selectClass} disabled={!imageActive} defaultValue="" onChange={(event) => updateImageWidth(event.target.value)}>
          <option value="">اندازه تصویر</option>
          <option value="25%">۲۵٪</option>
          <option value="50%">۵۰٪</option>
          <option value="75%">۷۵٪</option>
          <option value="100%">۱۰۰٪</option>
        </select>
        <ToolButton label="زیرنویس تصویر" title="ویرایش زیرنویس تصویر" disabled={!imageActive} onClick={updateImageCaption} />
        <span className="mx-1 h-6 w-px bg-[#e5e0d7] dark:bg-white/10" />

        <ToolButton label="جدول" title="درج جدول سه در سه" onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
        <ToolButton label="+ردیف" title="افزودن ردیف قبل" disabled={!editor.can().addRowBefore()} onClick={() => editor.chain().focus().addRowBefore().run()} />
        <ToolButton label="ردیف+" title="افزودن ردیف بعد" disabled={!editor.can().addRowAfter()} onClick={() => editor.chain().focus().addRowAfter().run()} />
        <ToolButton label="−ردیف" title="حذف ردیف" disabled={!editor.can().deleteRow()} onClick={() => editor.chain().focus().deleteRow().run()} />
        <ToolButton label="+ستون" title="افزودن ستون قبل" disabled={!editor.can().addColumnBefore()} onClick={() => editor.chain().focus().addColumnBefore().run()} />
        <ToolButton label="ستون+" title="افزودن ستون بعد" disabled={!editor.can().addColumnAfter()} onClick={() => editor.chain().focus().addColumnAfter().run()} />
        <ToolButton label="−ستون" title="حذف ستون" disabled={!editor.can().deleteColumn()} onClick={() => editor.chain().focus().deleteColumn().run()} />
        <ToolButton label="حذف جدول" title="حذف جدول" disabled={!editor.can().deleteTable()} onClick={() => editor.chain().focus().deleteTable().run()} />
        <ToolButton label="ادغام سلول" title="ادغام سلول‌های انتخاب‌شده" disabled={!editor.can().mergeCells()} onClick={() => editor.chain().focus().mergeCells().run()} />
        <ToolButton label="تقسیم سلول" title="تقسیم سلول ادغام‌شده" disabled={!editor.can().splitCell()} onClick={() => editor.chain().focus().splitCell().run()} />
        <label className="flex h-9 items-center gap-1 rounded-lg border border-transparent px-2 text-[10px] text-[#60666b] hover:bg-[#f5f3ed] dark:text-white/65 dark:hover:bg-white/[0.06]">
          رنگ سلول
          <input aria-label="رنگ پس‌زمینه سلول جدول" type="color" disabled={!editor.isActive('tableCell') && !editor.isActive('tableHeader')} className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0 disabled:cursor-not-allowed disabled:opacity-40" onChange={(event) => {
            const cellType = editor.isActive('tableHeader') ? 'tableHeader' : 'tableCell';
            editor.chain().focus().updateAttributes(cellType, { backgroundColor: event.target.value }).run();
          }} />
        </label>
        <span className="mx-1 h-6 w-px bg-[#e5e0d7] dark:bg-white/10" />

        <ToolButton label="خط" title="خط جداکننده" onClick={() => editor.chain().focus().setHorizontalRule().run()} />
        <ToolButton label="↶" title="واگرد" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()} />
        <ToolButton label="↷" title="ازنو" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()} />
      </div>

      <div className="min-h-[380px] [&_.tiptap]:min-h-[320px] [&_.tiptap]:outline-none [&_h1]:my-4 [&_h1]:text-3xl [&_h1]:font-black [&_h2]:my-3 [&_h2]:text-2xl [&_h2]:font-extrabold [&_h3]:my-3 [&_h3]:text-xl [&_h3]:font-bold [&_h4]:my-2 [&_h4]:text-lg [&_h4]:font-bold [&_p]:my-2 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pr-7 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pr-7 [&_blockquote]:my-4 [&_blockquote]:border-r-4 [&_blockquote]:border-[#ff5a1f] [&_blockquote]:pr-4 [&_blockquote]:text-[#77766f] [&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-[#171b1d] [&_pre]:p-4 [&_pre]:text-white [&_a]:text-[#ff5a1f] [&_a]:underline [&_figure]:my-5 [&_figure]:text-center [&_figure_img]:mx-auto [&_figure_img]:max-w-full [&_figure_figcaption]:mt-2 [&_figure_figcaption]:text-xs [&_figure_figcaption]:text-[#85877f] [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-[#ded9cf] [&_td]:p-2 [&_th]:border [&_th]:border-[#ded9cf] [&_th]:bg-[#f5f3ed] [&_th]:p-2 dark:[&_blockquote]:text-white/55 dark:[&_td]:border-white/15 dark:[&_th]:border-white/15 dark:[&_th]:bg-white/[0.06]">
        <EditorContent editor={editor} />
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eae6de] bg-[#faf9f6] px-4 py-3 text-[10px] text-[#929087] dark:border-white/10 dark:bg-white/[0.025]">
        <span>محتوا به‌صورت ساختار JSON ذخیره می‌شود و تنظیمات متن نیز همراه آن باقی می‌ماند.</span>
        <span>تصاویر از سیستم انتخاب و در سرور بارگذاری می‌شوند (حداکثر ۵ مگابایت).</span>
      </footer>
    </section>
  );
}
