import { createClient } from '@supabase/supabase-js'
import fs from 'fs'
import path from 'path'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('Error: NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY no encontrados en .env.local')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

const assetsToMigrate = [
  {
    localPath: 'public/images/body_map_full.png',
    storagePath: 'body_map_full.png'
  },
  {
    localPath: 'public/medical_questionnaire_rcd.pdf',
    storagePath: 'medical_questionnaire_rcd.pdf'
  },
  {
    localPath: 'public/logo.png',
    storagePath: 'logo.png'
  }
]

async function migrate() {
  console.log('🚀 Iniciando mudanza de assets a Supabase Storage...')

  // 1. Asegurar que el bucket existe
  const { data: bucket, error: bucketError } = await supabase.storage.createBucket('app-assets', {
    public: true
  })

  if (bucketError && (bucketError as any).error !== 'Duplicate') {
    console.log('ℹ️ El bucket app-assets ya existe o está listo.')
  } else {
    console.log('✅ Bucket app-assets creado correctamente.')
  }

  // 2. Subir archivos
  for (const asset of assetsToMigrate) {
    const filePath = path.join(process.cwd(), asset.localPath)
    if (!fs.existsSync(filePath)) {
      console.log(`⚠️ Archivo no encontrado: ${asset.localPath}`)
      continue
    }

    const fileBuffer = fs.readFileSync(filePath)
    const { error: uploadError } = await supabase.storage
      .from('app-assets')
      .upload(asset.storagePath, fileBuffer, {
        upsert: true,
        contentType: asset.localPath.endsWith('.png') ? 'image/png' : 'application/pdf'
      })

    if (uploadError) {
      console.error(`❌ Error subiendo ${asset.localPath}:`, uploadError.message)
    } else {
      console.log(`✅ ${asset.localPath} mudado con éxito a Supabase Storage.`)
    }
  }

  console.log('\n✨ Mudanza finalizada.')
  console.log('Ya puedes borrar los archivos físicos de la carpeta public/ para aligerar la app.')
}

migrate()
