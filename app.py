import os
import re
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template

app = Flask(__name__)

# Memory cache for release notes
cache = {
    "data": None,
    "last_fetched": None
}

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    try:
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
    except Exception as e:
        print(f"Error fetching feed from network: {e}")
        if cache["data"] is not None:
            return cache["data"], True
        raise e

    try:
        root = ET.fromstring(xml_data)
    except Exception as e:
        print(f"Error parsing XML data: {e}")
        if cache["data"] is not None:
            return cache["data"], True
        raise e

    # Atom Feed Namespace
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    
    for entry in root.findall('atom:entry', ns):
        title_el = entry.find('atom:title', ns)
        date_str = title_el.text if title_el is not None else "Unknown Date"
        
        updated_el = entry.find('atom:updated', ns)
        updated_str = updated_el.text if updated_el is not None else ""
        
        link_el = entry.find("atom:link[@rel='alternate']", ns)
        if link_el is None:
            link_el = entry.find("atom:link", ns)
        link_str = link_el.attrib.get('href') if link_el is not None else ""
        
        content_el = entry.find('atom:content', ns)
        content_html = content_el.text if content_el is not None else ""
        
        # Split content_html by <h3> tags to get individual updates
        parts = re.split(r'<h3>(.*?)</h3>', content_html)
        
        sub_updates = []
        if len(parts) > 1:
            for i in range(1, len(parts), 2):
                category = parts[i].strip()
                desc_html = parts[i+1].strip() if i+1 < len(parts) else ""
                
                # Strip HTML tags for clean text (e.g. for sharing)
                clean_desc = re.sub('<[^<]+?>', '', desc_html).strip()
                clean_desc = re.sub(r'\s+', ' ', clean_desc)
                
                sub_updates.append({
                    'category': category,
                    'content_html': desc_html,
                    'content_text': clean_desc
                })
        else:
            # Fallback if no <h3> categories are present
            clean_desc = re.sub('<[^<]+?>', '', content_html).strip()
            clean_desc = re.sub(r'\s+', ' ', clean_desc)
            sub_updates.append({
                'category': 'General',
                'content_html': content_html,
                'content_text': clean_desc
            })
            
        entries.append({
            'date': date_str,
            'updated': updated_str,
            'link': link_str,
            'updates': sub_updates
        })
    
    # Update cache
    cache["data"] = entries
    cache["last_fetched"] = "Recently"
    
    return entries, False

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    try:
        if cache["data"] is None:
            data, from_cache = fetch_and_parse_feed()
        else:
            data = cache["data"]
            from_cache = True
            
        return jsonify({
            "status": "success",
            "from_cache": from_cache,
            "count": len(data),
            "data": data
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

@app.route('/api/releases/refresh', methods=['POST'])
def refresh_releases():
    try:
        data, from_cache = fetch_and_parse_feed()
        return jsonify({
            "status": "success",
            "from_cache": from_cache,
            "count": len(data),
            "data": data
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5001, debug=True)
