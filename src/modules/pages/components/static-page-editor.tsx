'use client';

import type { JSONContent } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import Table from '@tiptap/extension-table';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import TableRow from '@tiptap/extension-table-row';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';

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

function ToolButton({ label, title, active = false, disabled = false, onClick }: ToolButtonProps) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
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

export default function StaticPageEditor({ content, onChange }: StaticPageEditorProps) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false, autolink: true },
      }),
      Image.configure({ allowBase64: false, inline: false }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content,
    editorProps: {
      attributes: {
        dir: 'rtl',
        class: 'tiptap min-h-[320px] px-5 py-4 text-sm leading-8 text-[#303438] outline-none dark:text-white/85',
      },
    },
    onUpdate: ({ editor: currentEditor }) => onChange(currentEditor.getJSON()),
  });

  function addLink() {
    if (!editor) return;

    if (editor.isActive('link')) {
      editor.chain().focus().unsetLink().run();
      return;
    }

    const href = window.prompt('آدرس لینک را وارد کنید:');
    if (!href?.trim()) return;

    const value = href.trim();
    if (!value.startsWith('/') && !/^https?:\/\//i.test(value) && !/^mailto:/i.test(value)) {
      window.alert('آدرس باید با / یا http:// یا https:// یا mailto: شروع شود.');
      return;
    }

    editor.chain().focus().extendMarkRange('link').setLink({ href: value }).run();
  }

  function addImage() {
    if (!editor) return;

    const src = window.prompt('آدرس تصویر را وارد کنید:');
    if (!src?.trim()) return;

    const value = src.trim();
    if (!value.startsWith('/') && !/^https?:\/\//i.test(value)) {
      window.alert('آدرس تصویر باید یک مسیر داخلی یا آدرس HTTP/HTTPS باشد.');
      return;
    }

    editor.chain().focus().setImage({ src: value, alt: '' }).run();
  }

  if (!editor) {
    return <div className="min-h-[380px] animate-pulse rounded-xl bg-[#f1efe9] dark:bg-white/[0.04]" />;
  }

  return (
    <section className="overflow-hidden rounded-xl border border-[#e6e1d8] bg-white dark:border-white/10 dark:bg-[#202526]">
      <div className="flex flex-wrap items-center gap-1 border-b border-[#eae6de] bg-[#faf9f6] p-2 dark:border-white/10 dark:bg-white/[0.025]">
        <ToolButton label="B" title="ضخیم" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} />
        <ToolButton label="I" title="مورب" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} />
        <ToolButton label="U" title="زیرخط" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()} />
        <ToolButton label="S" title="خط‌خورده" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()} />
        <span className="mx-1 h-6 w-px bg-[#e5e0d7] dark:bg-white/10" />
        <ToolButton label="متن" title="پاراگراف" active={editor.isActive('paragraph')} onClick={() => editor.chain().focus().setParagraph().run()} />
        <ToolButton label="H1" title="تیتر اول" active={editor.isActive('heading', { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} />
        <ToolButton label="H2" title="تیتر دوم" active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
        <ToolButton label="H3" title="تیتر سوم" active={editor.isActive('heading', { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} />
        <span className="mx-1 h-6 w-px bg-[#e5e0d7] dark:bg-white/10" />
        <ToolButton label="• فهرست" title="فهرست نشانه‌دار" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} />
        <ToolButton label="۱. فهرست" title="فهرست شماره‌دار" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
        <ToolButton label="نقل‌قول" title="نقل‌قول" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
        <span className="mx-1 h-6 w-px bg-[#e5e0d7] dark:bg-white/10" />
        <ToolButton label="لینک" title="افزودن یا حذف لینک" active={editor.isActive('link')} onClick={addLink} />
        <ToolButton label="تصویر" title="افزودن تصویر با آدرس" onClick={addImage} />
        <ToolButton label="جدول" title="درج جدول سه در سه" onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
        <ToolButton label="خط" title="خط جداکننده" onClick={() => editor.chain().focus().setHorizontalRule().run()} />
        <span className="mx-1 h-6 w-px bg-[#e5e0d7] dark:bg-white/10" />
        <ToolButton label="↶" title="واگرد" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()} />
        <ToolButton label="↷" title="ازنو" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()} />
      </div>

      <div className="min-h-[380px] [&_.tiptap]:min-h-[320px] [&_.tiptap]:outline-none [&_h1]:my-4 [&_h1]:text-2xl [&_h1]:font-black [&_h2]:my-3 [&_h2]:text-xl [&_h2]:font-extrabold [&_h3]:my-3 [&_h3]:text-lg [&_h3]:font-bold [&_p]:my-2 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pr-7 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pr-7 [&_blockquote]:my-4 [&_blockquote]:border-r-4 [&_blockquote]:border-[#ff5a1f] [&_blockquote]:pr-4 [&_blockquote]:text-[#77766f] [&_a]:text-[#ff5a1f] [&_a]:underline [&_img]:my-4 [&_img]:max-w-full [&_img]:rounded-xl [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-[#ded9cf] [&_td]:p-2 [&_th]:border [&_th]:border-[#ded9cf] [&_th]:bg-[#f5f3ed] [&_th]:p-2 dark:[&_blockquote]:text-white/55 dark:[&_td]:border-white/15 dark:[&_th]:border-white/15 dark:[&_th]:bg-white/[0.06]">
        <EditorContent editor={editor} />
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eae6de] bg-[#faf9f6] px-4 py-3 text-[10px] text-[#929087] dark:border-white/10 dark:bg-white/[0.025]">
        <span>محتوا به‌صورت ساختار JSON ذخیره می‌شود.</span>
        <span>برای درج تصویر، فعلاً باید آدرس تصویر را وارد کنید.</span>
      </footer>
    </section>
  );
}
