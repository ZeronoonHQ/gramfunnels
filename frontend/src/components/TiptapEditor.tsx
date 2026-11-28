import { useRef } from 'react';
import { Editor } from '@tinymce/tinymce-react';

// Self-hosted TinyMCE – import core so it bundles from node_modules
import 'tinymce/tinymce';
import 'tinymce/models/dom';
import 'tinymce/themes/silver';
import 'tinymce/icons/default';

// Dark skin
import 'tinymce/skins/ui/oxide-dark/skin.min.css';

// Plugins we use
import 'tinymce/plugins/advlist';
import 'tinymce/plugins/autolink';
import 'tinymce/plugins/lists';
import 'tinymce/plugins/link';
import 'tinymce/plugins/image';
import 'tinymce/plugins/charmap';
import 'tinymce/plugins/preview';
import 'tinymce/plugins/anchor';
import 'tinymce/plugins/searchreplace';
import 'tinymce/plugins/visualblocks';
import 'tinymce/plugins/code';
import 'tinymce/plugins/fullscreen';
import 'tinymce/plugins/insertdatetime';
import 'tinymce/plugins/media';
import 'tinymce/plugins/table';
import 'tinymce/plugins/help';
import 'tinymce/plugins/wordcount';

// Content CSS for dark styling inside the editor iframe
import contentCss from 'tinymce/skins/content/dark/content.min.css?raw';
import contentUiCss from 'tinymce/skins/ui/oxide-dark/content.inline.min.css?raw';

interface RichEditorProps {
  content: string;
  onChange: (html: string) => void;
}

export default function RichEditor({ content, onChange }: RichEditorProps) {
  const editorRef = useRef<any>(null);

  return (
    <div className="rounded-lg overflow-hidden border border-[#2A2A2A]">
      <Editor
        onInit={(_evt, editor) => { editorRef.current = editor; }}
        initialValue={content}
        onEditorChange={(newContent) => onChange(newContent)}
        init={{
          license_key: 'gpl',    // using GPL open-source version
          height: 600,
          menubar: false,
          skin: false,           // we imported skin CSS above
          content_css: false,    // we inject styles below
          content_style: `
            ${contentCss}
            ${contentUiCss}
            body {
              background: #121212;
              color: #F5F5F5;
              font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
              font-size: 15px;
              line-height: 1.75;
              padding: 16px 24px;
            }
            h1 { font-size: 2em; font-weight: 700; margin: 1.2em 0 0.6em; color: #F5F5F5; line-height: 1.25; }
            h2 { font-size: 1.5em; font-weight: 600; margin: 1.2em 0 0.5em; color: #F5F5F5; line-height: 1.3; }
            h3 { font-size: 1.25em; font-weight: 600; margin: 1em 0 0.4em; color: #F5F5F5; line-height: 1.35; }
            p { margin: 0.75em 0; }
            ul, ol { margin: 0.75em 0; padding-left: 1.75em; }
            ul { list-style-type: disc; }
            ol { list-style-type: decimal; }
            li { margin: 0.35em 0; }
            a { color: #5B9EF5; text-decoration: underline; }
            a:hover { color: #82B5F8; }
            strong { font-weight: 700; color: #F5F5F5; }
            blockquote { border-left: 3px solid #2A2A2A; padding: 0.5em 1em; margin: 1em 0; color: #B0B0B0; background: rgba(30,30,30,0.5); border-radius: 0 8px 8px 0; }
            code { background: #1A1A1A; padding: 0.15em 0.4em; border-radius: 4px; font-size: 0.9em; color: #B0B0B0; }
            pre { background: #1A1A1A; padding: 1em; border-radius: 8px; overflow-x: auto; margin: 1em 0; border: 1px solid #2A2A2A; }
            pre code { background: none; padding: 0; }
            table { width: 100%; border-collapse: collapse; margin: 1em 0; font-size: 0.9em; }
            th, td { border: 1px solid #2A2A2A; padding: 0.5em 0.75em; text-align: left; }
            th { background: #1A1A1A; font-weight: 600; color: #F5F5F5; }
            img { max-width: 100%; border-radius: 8px; margin: 1em 0; }
            hr { border: none; border-top: 1px solid #2A2A2A; margin: 1.5em 0; }
          `,
          plugins: [
            'advlist', 'autolink', 'lists', 'link', 'image', 'charmap', 'preview',
            'anchor', 'searchreplace', 'visualblocks', 'code', 'fullscreen',
            'insertdatetime', 'media', 'table', 'help', 'wordcount',
          ],
          toolbar:
            'undo redo | blocks | bold italic underline strikethrough | ' +
            'alignleft aligncenter alignright alignjustify | ' +
            'bullist numlist | blockquote code | ' +
            'link image table | removeformat | fullscreen code',
          block_formats: 'Paragraph=p; Heading 1=h1; Heading 2=h2; Heading 3=h3',
          link_default_target: '_blank',
          image_advtab: true,
          promotion: false,
          branding: false,
          statusbar: false,
        }}
      />
    </div>
  );
}
