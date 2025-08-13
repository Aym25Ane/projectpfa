'use client'

import { useState } from 'react'
import { Editor } from '@tinymce/tinymce-react'

interface RichTextEditorProps {
  value: string | undefined
  onChange: (value: string) => void
}

export default function RichTextEditor({ value, onChange }: RichTextEditorProps) {
  const [editorContent, setEditorContent] = useState(value)

  const handleEditorChange = (content: string) => {
    setEditorContent(content)
    onChange(content)
  }

  return (
    <Editor
      apiKey="4bcqyw41aofs9pza4tyialep42thkt8kbc3k9glvnwkv1mod"
      value={editorContent}
      init={{
        height: 500,
        menubar: true,
        plugins: [
          'advlist autolink lists link image charmap print preview anchor',
          'searchreplace visualblocks code fullscreen',
          'insertdatetime media table paste code help wordcount',
          'emoticons template paste textcolor colorpicker textpattern imagetools'
        ],
        toolbar1: 'undo redo | formatselect | bold italic underline strikethrough | alignleft aligncenter alignright alignjustify | bullist numlist outdent indent | link image',
        toolbar2: 'forecolor backcolor emoticons | fontselect fontsizeselect | table | hr removeformat | subscript superscript | charmap | fullscreen',
        content_style: 'body { font-family:Helvetica,Arial,sans-serif; font-size:14px }',
        fontsize_formats: '8pt 10pt 12pt 14pt 18pt 24pt 36pt',
        image_advtab: true,
        templates: [
          { title: 'Test template 1', content: 'Test 1' },
          { title: 'Test template 2', content: 'Test 2' }
        ],
        content_css: [
          '//fonts.googleapis.com/css?family=Lato:300,300i,400,400i',
          '//www.tinymce.com/css/codepen.min.css'
        ]
      }}
      onEditorChange={handleEditorChange}
    />
  )
}

