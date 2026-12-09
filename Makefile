UUID = super-launcher@ronicarvalho
SRC  = extension.js metadata.json stylesheet.css LICENSE \
       schemas/org.gnome.shell.extensions.super-launcher.gschema.xml

.PHONY: all clean install uninstall zip-file

all: zip-file

zip-file: $(UUID).zip

$(UUID).zip: $(SRC)
	rm -f $@
	gnome-extensions pack --force --extra-source=LICENSE -o . .
	mv $(UUID).shell-extension.zip $@

install: $(UUID).zip
	gnome-extensions install --force $(UUID).zip

uninstall:
	gnome-extensions uninstall $(UUID)

clean:
	rm -rf build $(UUID).zip
