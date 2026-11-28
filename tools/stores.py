"""Hand-written store metadata for the CÔS site.

Every fact here comes from the Instagram inventory (see the vault note
"Tiendas-y-productos"). Copy is in Honduran Spanish (voseo), written about the
stores in third person so the page never speaks as the store itself.

Store list confirmed by Charles on 2026-11-27: the 14 stores below are the ones
at CÔS today. Stores that left keep their photos in the source folder; build.py
skips them.
"""

SITE = {
    'name': 'CÔS Concept Store',
    'ig': 'cosconceptstore',
    'place': 'Plaza Ciudad Nueva',
    'place_detail': '2do nivel, a la par del elevador',
    'city': 'Tegucigalpa, Honduras',
    'maps_query': 'CÔS Concept Store, Plaza Ciudad Nueva, Tegucigalpa',
    # opening hours, local time (America/Tegucigalpa). day: 0 = domingo
    'hours': {'weekday': [10, 20], 'sunday': [11, 16]},
    'hours_text': [['Lunes a sábado', '10:00 am – 8:00 pm'], ['Domingo', '11:00 am – 4:00 pm']],
    'brands_phone': '9924-1960',
    'updated': 'noviembre 2026',
}

CATEGORIES = [
    {'id': 'joyeria', 'name': 'Joyería', 'long': 'Joyería y accesorios',
     'line': 'Dorados, perlas y piezas hechas a mano para estrenar hoy.'},
    {'id': 'moda', 'name': 'Moda', 'long': 'Ropa',
     'line': 'Looks de semana y bodys para armar el outfit completo.'},
    {'id': 'belleza', 'name': 'Belleza', 'long': 'Belleza, skincare y perfumes',
     'line': 'Skincare, maquillaje y perfumes de las marcas que ya seguís.'},
    {'id': 'hogar', 'name': 'Hogar', 'long': 'Hogar, velas y regalos',
     'line': 'Velas, decoración y regalos para que la casa huela a nuevo.'},
    {'id': 'hallazgos', 'name': 'Cámaras', 'long': 'Cámaras instantáneas',
     'line': 'Instax y Polaroid para que el recuerdo salga en papel, con film y álbumes para guardarlo.'},
]

# csv: store name used in productos.csv (None = store without product photos yet)
STORES = [
    # ---------------------------------------------------------------- joyería
    {'id': 'de-abolengo', 'name': 'De Abolengo', 'full': 'De Abolengo by Grace', 'cat': 'joyeria', 'ig': 'de_abolengo', 'csv': 'De Abolengo',
     'tagline': 'Joyería artesanal y abanicos pintados a mano',
     'blurb': 'Collares, decenarios y piezas statement hechas con arte y elegancia. Cuando aprieta el calor, sus abanicos pintados a mano se roban la vitrina.',
     'tags': ['Collares', 'Decenarios', 'Abanicos pintados a mano', 'Joyería colombiana']},
    {'id': 'galante', 'name': 'Galante', 'cat': 'joyeria', 'ig': 'galantehn', 'csv': 'Galante',
     'tagline': 'Joyería trendy y delicada',
     'blurb': 'Aretes, anillos ajustables y piezas doradas pensadas para usar todos los días.',
     'tags': ['Aretes', 'Anillos ajustables', 'Piezas doradas', 'Pulseras']},
    {'id': 'soho-shop', 'name': 'Soho Shop', 'cat': 'joyeria', 'ig': 'sohoshophn_', 'csv': 'Soho Shop',
     'tagline': 'Joyería con colecciones propias',
     'blurb': 'Colecciones con nombre y apellido: Game. Set. Style., inspirada en el tenis, y Timeless Grace, de aire vintage y con piedras.',
     'tags': ['Collares', 'Aretes', 'Game. Set. Style.', 'Timeless Grace']},
    {'id': 'sol-marino', 'name': 'Sol Marino', 'cat': 'joyeria', 'ig': 'solmarinohn', 'csv': 'Sol Marino',
     'tagline': 'Joyería waterproof con alma de playa',
     'blurb': 'Anillos ajustables, brazaletes waterproof y mixed metals con aire de playa. También arman collares personalizados.',
     'tags': ['Brazaletes waterproof', 'Anillos ajustables', 'Aretes statement', 'Mixed metals']},
    {'id': 'zohra', 'name': 'ZOHRA', 'cat': 'joyeria', 'ig': 'zohra_joyas', 'csv': 'Zohra',
     'tagline': 'Joyería artesanal a precio accesible',
     'blurb': 'Brazaletes, aretes y collares artesanales con mucha actitud, a precios que dan ganas de llevarse más de uno.',
     'tags': ['Brazaletes', 'Aretes', 'Collares']},
    {'id': 'pontlo', 'name': 'PonTlo', 'cat': 'joyeria', 'ig': 'pontlo_hn', 'csv': 'PonTlo',
     'tagline': 'Accesorios, belleza y marcas de moda',
     'blurb': 'Carteras, lentes y joyas junto a productos de marcas como Rhode, eos, Gisou, Touchland y Lemme.',
     'tags': ['Carteras y crossbody', 'Rhode', 'eos', 'Gisou', 'Lemme']},
    # ---------------------------------------------------------------- moda
    {'id': 'mix-and-match', 'name': 'Mix and Match', 'cat': 'moda', 'ig': None, 'csv': 'Mix and Match',
     'tagline': 'Ropa y bodys con asesoría de tallas',
     'blurb': 'Looks resueltos para toda la semana y bodys, con asesoría para dar con tu talla.',
     'tags': ['Looks de semana', 'Bodys', 'Asesoría de tallas']},
    # ---------------------------------------------------------------- belleza
    {'id': 'sisters-shop', 'name': 'Sisters Shop', 'full': 'Sisters Shop HN', 'cat': 'belleza', 'ig': 'sistersshophn_', 'csv': 'Sisters Shop',
     'tagline': 'Belleza y cuidado personal de marca',
     'blurb': 'Maquillaje y cuidado personal de marcas como Lancôme, Clinique, e.l.f. y Moira. Su stand queda entrando, a la izquierda.',
     'tags': ['Lancôme', 'Clinique', 'e.l.f.', 'Moira']},
    # Nomi was "por confirmar" in the inventory; Charles confirmed it on 2026-11-27.
    # Copy from its own Instagram bio and posts, read the same day.
    {'id': 'nomi', 'name': 'Nomi', 'cat': 'belleza', 'ig': 'nomi.hn', 'csv': None,
     'tagline': 'Skincare coreano',
     'blurb': 'Una K-beauty boutique con skincare que llega desde Corea: sérums, cremas para la barrera de la piel, protector solar y parches para ojos de marcas como Dr. Althea, Numbuzin y Round Lab.',
     'tags': ['Dr. Althea', 'Numbuzin', 'Mixsoon', 'Round Lab', 'AXIS-Y']},
    {'id': 'import-504', 'name': 'Import 504', 'cat': 'belleza', 'ig': 'import504hn', 'csv': 'Import 504',
     'tagline': 'Perfumería de diseñador',
     'blurb': 'Perfumes de diseñador para elegir con calma: Ariana Grande Cloud, Burberry Her, Parfums de Marly Valaya y más.',
     'tags': ['Ariana Grande', 'Burberry', 'Carolina Herrera', 'Parfums de Marly']},
    # ---------------------------------------------------------------- hogar
    {'id': 'cozy-home-deco', 'name': 'Cozy Home Deco', 'cat': 'hogar', 'ig': 'cozyhomedecohn', 'csv': 'Cozy Home Deco',
     'tagline': 'Decoración y mesa para cada temporada',
     'blurb': 'Jarrones, canastas, caminos de mesa y la decoración de cada temporada. También tiene Vanto, su línea de regalos para hombre.',
     'tags': ['Decoración', 'Mesa y cocina', 'Navidad', 'Vanto']},
    {'id': 'aromatique', 'name': 'Aromatique', 'cat': 'hogar', 'ig': 'aromatique_hn', 'csv': 'Aromatique',
     'tagline': 'Velas de soya 100% hondureñas',
     'blurb': 'Velas de soya artesanales, room sprays, difusores y aceites aromáticos hechos en Honduras.',
     'tags': ['Velas de soya', 'Room sprays', 'Difusores', 'Aceites aromáticos']},
    {'id': 'pink-stuff-home', 'name': 'The Pink Stuff Home', 'cat': 'hogar', 'ig': 'pinkstuffhome', 'csv': 'Pink Stuff Home',
     'tagline': 'Limpieza, cocina y organización',
     'blurb': 'The Pink Stuff, esponjas Scrub Daddy, sartenes Caraway y CAROTE, y todo para tener la casa en orden.',
     'tags': ['The Pink Stuff', 'Scrub Daddy', 'Caraway', 'CAROTE']},
    # ---------------------------------------------------------------- cámaras
    {'id': 'instashop', 'name': 'Instashop', 'cat': 'hallazgos', 'ig': 'instashop.hnd', 'csv': None,
     'tagline': 'The Polaroid and Instax Store',
     'blurb': 'Cámaras instantáneas Instax, Polaroid y Kodak, con film, cases y álbumes para guardar el recuerdo.',
     'tags': ['Instax', 'Polaroid', 'Kodak', 'Film y álbumes']},
]

# Display names for products whose CSV description carries notes. key = (csv store, file number)
NAMES = {
    ('Aromatique', '01'): 'Lámpara calentadora con vela Moon Blossom',
    ('Aromatique', '07'): 'Room & linen sprays',
    ('Galante', '04'): 'Pulsera italiana con perlas y pulsera con medalla',
    ('Galante', '09'): 'Aretes y cadena dorados',
    ('Import 504', '03'): 'Valaya Eau de Parfum',
    ('Import 504', '04'): 'Her Eau de Parfum',
    ('Mix and Match', '01'): 'Looks de lunes a viernes',
    ('Pink Stuff Home', '01'): 'Ceramic Fry Pan, Cream',
    ('Pink Stuff Home', '02'): 'Soap Daddy',
    ('Pink Stuff Home', '03'): 'EasyWring RinseClean',
    ('Pink Stuff Home', '04'): 'All Purpose Floor Cleaner',
    ('Pink Stuff Home', '07'): 'Set de 10 utensilios de silicona',
    ('PonTlo', '02'): 'Glazed Donut After Shave Oil',
    ('PonTlo', '03'): 'Body Lotion Vanilla Cashmere',
    ('PonTlo', '05'): 'Debloat Gummies',
    ('PonTlo', '06'): 'Lip Bliss Mini Lip Oil Set',
    ('Sisters Shop', '01'): 'Love Steady Liquid Blush',
    ('Soho Shop', '04'): 'Aretes de aro en espiral',
    ('Sol Marino', '01'): 'Anillo dorado de textura fundida',
    ('Sol Marino', '02'): 'Pulsera de perlas con bolitas doradas',
    ('Sol Marino', '05'): 'Brazalete dorado martillado',
    ('Sol Marino', '07'): 'Aretes dorados de caracol',
    ('Zohra', '03'): 'Brazalete dorado de alambres',
}

# Brand shown on the tile when it differs from what the CSV says. key as above
BRANDS = {
    ('Pink Stuff Home', '03'): 'O-Cedar',
    ('Pink Stuff Home', '04'): 'The Pink Stuff',
    ('PonTlo', '06'): 'Clarins',
}

# Brands sold at CÔS according to the stores' own posts (used in the brands marquee)
BRAND_WALL = ['Rhode', 'Lancôme', 'Burberry', 'e.l.f.', 'Round Lab', 'Clinique', 'Carolina Herrera', 'eos', 'Numbuzin',
              'Gisou', 'Lemme', 'Parfums de Marly', 'Ariana Grande', 'Caraway', 'Scrub Daddy', 'Dr. Althea',
              'The Pink Stuff', 'CAROTE', 'Instax', 'Polaroid', 'Touchland', 'Moira', 'Truly']

EVENTS = ['It Girl Day', 'Charm Bar', 'Christmas in July', 'Bazar Patrio', 'Moms & Mimosas',
          'Pumpkin Painting', 'Gingerbread Painting', 'Christmas Cocktail Party']
