"use client"

import { useState } from "react"
import { Editor } from "@tinymce/tinymce-react"

interface RichTextEditorProps {
  value: string | undefined
  onChange: (value: string) => void
}

export default function RichTextEditor({
  value,
  onChange,
}: RichTextEditorProps) {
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
          "lists",
          "link",
          "image",
          "table",
          "code",
          "help",
          "wordcount",
          "searchreplace",
          "visualblocks",
          "fullscreen",
          "emoticons",
          "charmap",
        ],
        toolbar:
          "undo redo | formatselect | bold italic underline | alignleft aligncenter alignright | bullist numlist | link image table | code fullscreen | help",
        content_style:
          "body { font-family:Helvetica,Arial,sans-serif; font-size:14px }",
        image_advtab: true,
        // Use cloud-based plugins to avoid loading issues in Next.js
        cloud_image_cors_hosts: ["localhost", "127.0.0.1"],
        // Disable problematic plugins that cause loading errors
        external_plugins: {},
        // Enable basic styling
        block_formats:
          "Paragraph=p; Header 1=h1; Header 2=h2; Header 3=h3; Header 4=h4; Header 5=h5; Header 6=h6;",
        font_formats:
          "Arial=arial,helvetica,sans-serif; Courier New=courier new,courier,monospace; AkrutiKndPadmini=Akpdmi-n",
      }}
      onEditorChange={handleEditorChange}
    />
  )
}
